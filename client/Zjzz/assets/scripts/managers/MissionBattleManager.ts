import { BattleEventModel } from '../models/BattleEventModel';
import { BattlePlayerInput } from '../models/BattleInputModel';
import { BattleResultModel } from '../models/BattleResultModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import { BattleUnitModel } from '../models/BattleUnitModel';
import {
    MissionDefendTargetState,
    MissionEnemyGroupDefinition,
    MissionInteractableDefinition,
    MissionObjectiveDefinition,
    MissionObjectiveState,
    MissionStageDefinition,
    MissionTriggerDefinition,
} from '../models/MissionStageModel';
import {
    StageDefinition,
    StageMinionRole,
} from '../models/StageModel';
import { FormationCommand } from '../models/SquadModel';
import { BattleAiManager } from './BattleAiManager';
import { BattleQueryManager } from './BattleQueryManager';
import { BattleRuntime } from './BattleRuntime';
import { CombatManager } from './CombatManager';
import { FormationManager } from './FormationManager';
import { NavigationManager } from './NavigationManager';
import {
    PlayerCommanderLoadout,
    UnitManager,
} from './UnitManager';

export class MissionBattleManager implements BattleRuntime {
    readonly stage: StageDefinition;
    private field: BattlefieldModel | null = null;
    private query = new BattleQueryManager();
    private formation = new FormationManager();
    private ai: BattleAiManager;
    private combat = new CombatManager();
    private readonly units = new UnitManager();
    private readonly navigation: NavigationManager;
    private readonly groupUnits = new Map<string, Set<string>>();
    private readonly spawnedGroups = new Set<string>();
    private readonly completedTriggers = new Set<string>();
    private readonly completedInteractables = new Set<string>();
    private readonly objectiveComplete = new Map<string, boolean>();
    private readonly interactSeconds = new Map<string, number>();
    private readonly defendSeconds = new Map<string, number>();
    private readonly defendTargetUnitIds = new Map<string, string>();
    private readonly missionItemCounts = new Map<string, number>();
    private completionRemaining = 0;

    constructor(
        private readonly mission: MissionStageDefinition,
        private readonly playerLoadout?: PlayerCommanderLoadout,
    ) {
        this.stage = createViewStage(mission);
        this.navigation = new NavigationManager(this.stage);
        this.ai = new BattleAiManager(this.query, this.formation, this.navigation);
        this.reset();
    }

    get battlefield(): BattlefieldModel {
        if (!this.field) {
            throw new Error('任务战场尚未初始化');
        }
        return this.field;
    }

    get result(): BattleResultModel | null {
        return this.field?.result ?? null;
    }

    get formationCommand(): FormationCommand {
        return 'FOLLOW';
    }

    get navigationManager(): NavigationManager {
        return this.navigation;
    }

    get objectiveStates(): MissionObjectiveState[] {
        return this.mission.objectives.map((objective) => {
            const complete = this.objectiveComplete.get(objective.id) === true;
            const progress = this.objectiveProgress(objective);
            return {
                id: objective.id,
                description: objective.description,
                required: objective.required,
                complete,
                progress,
                target: objectiveTarget(objective),
            };
        });
    }

    get defendTargetStates(): MissionDefendTargetState[] {
        return this.mission.interactables
            .filter((interactable) => this.defendTargetUnitIds.has(interactable.id))
            .map((interactable) => {
                const unitId = this.defendTargetUnitIds.get(interactable.id) ?? '';
                const unit = this.battlefield.units.get(unitId);
                return {
                    interactableId: interactable.id,
                    unitId,
                    displayName: interactable.displayName ?? interactable.id,
                    hp: unit?.hp ?? 0,
                    maxHp: unit?.maxHp ?? interactable.maxHp ?? 0,
                    alive: unit?.alive ?? false,
                };
            });
    }

    setFormationCommand(_command: FormationCommand): void {
        // Mission units use automatic follow and combat behavior.
    }

    reset(): void {
        this.field = new BattlefieldModel();
        this.field.mode = 'MISSION';
        this.field.stage = this.stage;
        this.field.missionPhase = 'ACTIVE';
        this.field.missionObjectiveCount = this.mission.completion.requiredObjectives.length;
        this.field.waveCount = this.field.missionObjectiveCount;
        this.field.waveNumber = 0;
        this.field.waveState = 'FIGHTING';
        this.query = new BattleQueryManager();
        this.formation = new FormationManager();
        this.formation.setWorldBounds(this.stage.map.world);
        this.combat = new CombatManager();
        this.ai = new BattleAiManager(this.query, this.formation, this.navigation);
        this.groupUnits.clear();
        this.spawnedGroups.clear();
        this.completedTriggers.clear();
        this.completedInteractables.clear();
        this.objectiveComplete.clear();
        this.interactSeconds.clear();
        this.defendSeconds.clear();
        this.defendTargetUnitIds.clear();
        this.missionItemCounts.clear();
        this.completionRemaining = 0;

        const playerUnits = this.units.createMissionPlayerArmy(
            this.playerLoadout,
            this.stage,
            this.mission.deployment.baseCapacity,
        );
        this.registerUnits(playerUnits, true);
        this.spawnDefendTargets();
        this.query.rebuild(this.field.aliveUnits);

        for (const group of this.mission.enemyGroups) {
            if (!group.triggerId) {
                this.spawnGroup(group);
            }
        }
        for (const trigger of this.mission.triggers) {
            if (trigger.type === 'ON_STAGE_START') {
                this.fireTrigger(trigger);
            }
        }
        this.updateMissionObjectiveStates(0);
    }

    update(
        deltaSeconds: number,
        playerInput: BattlePlayerInput | null = null,
        manualPlayerControl = false,
    ): BattleEventModel[] {
        const field = this.battlefield;
        if (field.result) {
            return [];
        }
        if (field.missionPhase === 'RESULT_PENDING') {
            this.completionRemaining = Math.max(
                0,
                this.completionRemaining - deltaSeconds,
            );
            if (this.completionRemaining <= 0) {
                this.finish(field, 'PLAYER', '任务目标完成');
            }
            return [];
        }

        field.elapsedSeconds += deltaSeconds;
        const timeLimit = this.mission.failure.timeLimitSeconds;
        if (timeLimit !== undefined && field.elapsedSeconds >= timeLimit) {
            this.finish(field, 'ENEMY', `任务超时（${timeLimit}秒）`);
            field.missionStatusText = `任务失败：超过${timeLimit}秒时限`;
            return [];
        }
        field.tick += 1;
        this.query.rebuild(field.aliveUnits);
        this.ai.update(
            field,
            deltaSeconds,
            manualPlayerControl ? 'P-COMMANDER' : null,
        );
        if (manualPlayerControl && playerInput) {
            this.query.rebuild(field.aliveUnits);
            this.updatePlayerCommander(field, playerInput, deltaSeconds);
        }
        this.query.rebuild(field.aliveUnits);
        const events = this.combat.update(field, deltaSeconds);
        this.query.rebuild(field.aliveUnits);
        this.updateMissionObjectiveStates(deltaSeconds);
        if (field.result) {
            return events;
        }
        this.evaluateTriggers();
        if (this.requiredObjectivesComplete()) {
            field.missionPhase = 'RESULT_PENDING';
            field.missionStatusText = '任务完成，1秒后结算';
            this.completionRemaining = this.mission.completion.delayMs / 1000;
            field.waveNumber = field.missionObjectiveCount;
            return events;
        }
        const commander = field.units.get('P-COMMANDER');
        if (!commander?.alive) {
            field.missionPhase = 'DEFEAT';
            this.finish(field, 'ENEMY', '玩家主机甲被摧毁');
        }
        return events;
    }

    private updatePlayerCommander(
        field: BattlefieldModel,
        input: BattlePlayerInput,
        deltaSeconds: number,
    ): void {
        const commander = field.units.get('P-COMMANDER');
        if (!commander?.alive) {
            return;
        }
        const magnitude = Math.hypot(input.moveX, input.moveY);
        if (magnitude > 0.12) {
            const moveX = input.moveX / Math.max(1, magnitude);
            const moveY = input.moveY / Math.max(1, magnitude);
            const moved = this.navigation.moveByDirection(
                commander.position,
                moveX,
                moveY,
                commander.moveSpeed * deltaSeconds,
                commander.radius,
            );
            commander.facingRadians = Math.atan2(moveY, moveX);
            commander.state = moved ? 'MOVE' : 'IDLE';
        } else {
            commander.state = 'IDLE';
        }
        if (!input.fireHeld) {
            commander.targetId = null;
            return;
        }
        const target = this.query.findNearestEnemy(
            commander,
            commander.attackRange,
        );
        commander.targetId = target?.id ?? null;
        if (target) {
            commander.faceTowards(target.position);
            commander.state = 'ATTACK';
        }
    }

    private updateMissionObjectiveStates(deltaSeconds: number): boolean {
        const commander = this.battlefield.units.get('P-COMMANDER');
        if (!commander?.alive) {
            return false;
        }
        const destroyedProtectedTarget = this.destroyedProtectedTarget();
        if (destroyedProtectedTarget) {
            this.failDefendTarget(destroyedProtectedTarget);
            return true;
        }
        for (const objective of this.mission.objectives) {
            if (!this.isObjectiveAvailable(objective)
                || this.objectiveComplete.get(objective.id)) {
                continue;
            }
            switch (objective.type) {
                case 'ELIMINATE_GROUP':
                case 'OPTIONAL_KILL':
                    if (objective.targetId && this.groupDefeated(objective.targetId)) {
                        this.completeObjective(objective.id);
                    }
                    break;
                case 'REACH_ZONE':
                    if (objective.targetId
                        && this.isCommanderInsideMarker(objective.targetId)) {
                        this.completeObjective(objective.id);
                    }
                    break;
                case 'SURVIVE_TIME':
                    if (objective.durationSeconds
                        && this.battlefield.elapsedSeconds >= objective.durationSeconds) {
                        this.completeObjective(objective.id);
                    }
                    break;
                case 'COLLECT_ITEM':
                    if (objective.targetId
                        && (this.missionItemCounts.get(objective.targetId) ?? 0)
                            >= (objective.count ?? 0)) {
                        this.completeObjective(objective.id);
                    }
                    break;
                case 'INTERACT':
                    this.updateInteraction(objective, deltaSeconds);
                    break;
                case 'DEFEND_TARGET':
                    if (this.updateDefendTarget(objective, deltaSeconds)) {
                        return true;
                    }
                    break;
            }
        }
        this.syncMissionProgress();
        return false;
    }

    private destroyedProtectedTarget(): BattleUnitModel | null {
        for (const interactableId of this.mission.failure.protectedTargetIds ?? []) {
            const unitId = this.defendTargetUnitIds.get(interactableId);
            const target = unitId
                ? this.battlefield.units.get(unitId)
                : undefined;
            if (target && !target.alive) {
                return target;
            }
        }
        return null;
    }

    private updateDefendTarget(
        objective: MissionObjectiveDefinition,
        deltaSeconds: number,
    ): boolean {
        const interactableId = objective.targetId;
        const unitId = interactableId
            ? this.defendTargetUnitIds.get(interactableId)
            : undefined;
        const target = unitId
            ? this.battlefield.units.get(unitId)
            : undefined;
        if (!interactableId || !target) {
            return false;
        }
        if (!target.alive) {
            this.failDefendTarget(target);
            return true;
        }
        const elapsed = (this.defendSeconds.get(objective.id) ?? 0)
            + deltaSeconds;
        this.defendSeconds.set(objective.id, elapsed);
        if (elapsed >= (objective.durationSeconds ?? 1)) {
            this.completeObjective(objective.id);
        }
        return false;
    }

    private failDefendTarget(target: BattleUnitModel): void {
        const field = this.battlefield;
        field.missionPhase = 'DEFEAT';
        field.missionStatusText = `任务失败：${target.displayName}被摧毁`;
        this.finish(
            field,
            'ENEMY',
            `防守目标被摧毁：${target.displayName}`,
        );
    }

    private updateInteraction(
        objective: MissionObjectiveDefinition,
        deltaSeconds: number,
    ): void {
        const interactable = this.mission.interactables.find(
            (candidate) => candidate.id === objective.targetId,
        );
        if (!interactable || this.completedInteractables.has(interactable.id)) {
            return;
        }
        if (!this.isCommanderInsideMarker(interactable.markerId)) {
            this.interactSeconds.set(interactable.id, 0);
            return;
        }
        const elapsed = (this.interactSeconds.get(interactable.id) ?? 0)
            + deltaSeconds;
        this.interactSeconds.set(interactable.id, elapsed);
        if (elapsed < interactable.durationSeconds) {
            return;
        }
        this.completedInteractables.add(interactable.id);
        if (interactable.itemId) {
            this.missionItemCounts.set(
                interactable.itemId,
                (this.missionItemCounts.get(interactable.itemId) ?? 0)
                    + (interactable.itemCount ?? 1),
            );
        }
        this.completeObjective(objective.id);
    }

    private evaluateTriggers(): void {
        for (const trigger of this.mission.triggers) {
            if (this.completedTriggers.has(trigger.id)) {
                continue;
            }
            if (triggerConditionMet(this.mission, trigger, {
                commanderInside: (markerId) => this.isCommanderInsideMarker(markerId),
                objectiveComplete: (id) => this.objectiveComplete.get(id) === true,
                groupDefeated: (id) => this.groupDefeated(id),
                interactableComplete: (id) => this.completedInteractables.has(id),
            })) {
                this.fireTrigger(trigger);
            }
        }
    }

    private fireTrigger(trigger: MissionTriggerDefinition): void {
        if (this.completedTriggers.has(trigger.id)) {
            return;
        }
        this.completedTriggers.add(trigger.id);
        const group = this.mission.enemyGroups.find(
            (candidate) => candidate.id === trigger.targetId,
        );
        if (group) {
            this.spawnGroup(group);
        }
    }

    private spawnGroup(group: MissionEnemyGroupDefinition): void {
        if (this.spawnedGroups.has(group.id)) {
            return;
        }
        this.spawnedGroups.add(group.id);
        const units = this.units.createMissionEnemyGroup(group, this.stage);
        this.groupUnits.set(group.id, new Set(units.map((unit) => unit.id)));
        this.registerUnits(units, false);
    }

    private spawnDefendTargets(): void {
        const targetIds = new Set<string>(
            this.mission.objectives
                .filter((objective) => objective.type === 'DEFEND_TARGET')
                .map((objective) => objective.targetId)
                .filter((id): id is string => Boolean(id)),
        );
        for (const id of this.mission.failure.protectedTargetIds ?? []) {
            targetIds.add(id);
        }
        for (const interactable of this.mission.interactables) {
            if (!targetIds.has(interactable.id) || !interactable.maxHp) {
                continue;
            }
            const marker = this.stage.map.markers[interactable.markerId];
            if (!marker) {
                continue;
            }
            const unitId = `D-${interactable.id}`;
            const target = new BattleUnitModel({
                id: unitId,
                faction: 'PLAYER',
                role: 'ASSAULT',
                displayName: interactable.displayName ?? interactable.id,
                x: marker.x,
                y: marker.y,
                maxHp: interactable.maxHp,
                armor: interactable.armor ?? 0,
                attack: 0,
                attackRange: 0,
                moveSpeed: 0,
                aggroRange: 0,
                attackInterval: 1,
                radius: interactable.radius ?? 32,
                initialCooldown: 1,
                structureId: interactable.id,
            });
            this.battlefield.units.set(target.id, target);
            this.defendTargetUnitIds.set(interactable.id, target.id);
        }
    }

    private registerUnits(
        units: readonly BattleUnitModel[],
        assignFormation: boolean,
    ): void {
        const field = this.battlefield;
        this.snapUnitsToNavigation(units);
        for (const unit of units) {
            field.units.set(unit.id, unit);
        }
        if (assignFormation) {
            this.formation.assignInitialPositions([...units]);
        }
        const squads = this.formation.createSquads([...field.units.values()]);
        for (const [id, squad] of squads) {
            field.squads.set(id, squad);
        }
    }

    private snapUnitsToNavigation(units: readonly BattleUnitModel[]): void {
        for (const unit of units) {
            if (this.navigation.isPointWalkable(unit.position, unit.radius)) {
                continue;
            }
            const point = this.navigation.nearestWalkablePoint(
                unit.position,
                unit.radius,
            );
            if (point) {
                unit.position = point;
            }
        }
    }

    private isObjectiveAvailable(objective: MissionObjectiveDefinition): boolean {
        return (objective.dependsOn ?? []).every(
            (dependency) => this.objectiveComplete.get(dependency) === true,
        );
    }

    private completeObjective(id: string): void {
        if (this.objectiveComplete.get(id)) {
            return;
        }
        this.objectiveComplete.set(id, true);
        this.battlefield.waveNumber = this.mission.completion.requiredObjectives
            .filter((objectiveId) => this.objectiveComplete.get(objectiveId))
            .length;
    }

    private objectiveProgress(objective: MissionObjectiveDefinition): number {
        if (this.objectiveComplete.get(objective.id)) {
            return objectiveTarget(objective);
        }
        switch (objective.type) {
            case 'COLLECT_ITEM':
                return Math.min(
                    objectiveTarget(objective),
                    this.missionItemCounts.get(objective.targetId ?? '') ?? 0,
                );
            case 'INTERACT': {
                const interactable = this.mission.interactables.find(
                    (candidate) => candidate.id === objective.targetId,
                );
                return Math.min(
                    1,
                    interactable
                        ? (this.interactSeconds.get(interactable.id) ?? 0)
                            / interactable.durationSeconds
                        : 0,
                );
            }
            case 'SURVIVE_TIME':
                return Math.min(
                    objectiveTarget(objective),
                    this.battlefield.elapsedSeconds,
                );
            case 'DEFEND_TARGET':
                return Math.min(
                    objectiveTarget(objective),
                    this.defendSeconds.get(objective.id) ?? 0,
                );
            case 'ELIMINATE_GROUP':
            case 'OPTIONAL_KILL': {
                const ids = this.groupUnits.get(objective.targetId ?? '');
                return ids && [...ids].every(
                    (id) => !this.battlefield.units.get(id)?.alive,
                ) ? 1 : 0;
            }
            default:
                return 0;
        }
    }

    private requiredObjectivesComplete(): boolean {
        return this.mission.completion.requiredObjectives.every(
            (id) => this.objectiveComplete.get(id) === true,
        );
    }

    private groupDefeated(groupId: string): boolean {
        const ids = this.groupUnits.get(groupId);
        if (!ids || !this.spawnedGroups.has(groupId)) {
            return false;
        }
        return [...ids].every(
            (id) => !this.battlefield.units.get(id)?.alive,
        );
    }

    private isCommanderInsideMarker(markerId: string): boolean {
        const commander = this.battlefield.units.get('P-COMMANDER');
        const marker = this.stage.map.markers[markerId];
        if (!commander?.alive || !marker) {
            return false;
        }
        const halfWidth = marker.width > 0 ? marker.width / 2 : 36;
        const halfHeight = marker.height > 0 ? marker.height / 2 : 36;
        return Math.abs(commander.position.x - marker.x) <= halfWidth
            && Math.abs(commander.position.y - marker.y) <= halfHeight;
    }

    private syncMissionProgress(): void {
        const field = this.battlefield;
        field.missionCompleteCount = this.mission.completion.requiredObjectives
            .filter((id) => this.objectiveComplete.get(id))
            .length;
        field.waveNumber = field.missionCompleteCount;
        const next = this.mission.objectives.find(
            (objective) => objective.required
                && !this.objectiveComplete.get(objective.id)
                && this.isObjectiveAvailable(objective),
        );
        const nextProgress = next
            ? formatObjectiveProgress(
                this.objectiveProgress(next),
                objectiveTarget(next),
            )
            : '';
        const defendHealth = next?.type === 'DEFEND_TARGET'
            ? this.defendTargetHealthText(next)
            : '';
        field.missionStatusText = next
            ? `${next.description} ${nextProgress}${defendHealth} · 任务 ${field.missionCompleteCount}/${field.missionObjectiveCount}`
            : `任务进行中（${field.missionCompleteCount}/${field.missionObjectiveCount}）`;
    }

    private defendTargetHealthText(objective: MissionObjectiveDefinition): string {
        const unitId = objective.targetId
            ? this.defendTargetUnitIds.get(objective.targetId)
            : undefined;
        const target = unitId
            ? this.battlefield.units.get(unitId)
            : undefined;
        if (!target || target.maxHp <= 0) {
            return '';
        }
        const percentage = Math.max(
            0,
            Math.min(100, Math.round(target.hp / target.maxHp * 100)),
        );
        return ` · 目标 ${percentage}%`;
    }

    private finish(
        field: BattlefieldModel,
        winner: BattleResultModel['winner'],
        reason: string,
    ): void {
        field.projectiles.length = 0;
        field.waveState = winner === 'PLAYER' ? 'VICTORY' : 'DEFEAT';
        field.missionPhase = winner === 'PLAYER' ? 'VICTORY' : 'DEFEAT';
        field.result = new BattleResultModel(
            winner,
            reason,
            field.elapsedSeconds,
            this.totalKills(field, 'PLAYER'),
            this.totalKills(field, 'ENEMY'),
        );
    }

    private totalKills(
        field: BattlefieldModel,
        faction: BattleUnitModel['faction'],
    ): number {
        let total = 0;
        for (const unit of field.units.values()) {
            if (unit.faction === faction) {
                total += unit.kills;
            }
        }
        return total;
    }
}

interface TriggerContext {
    commanderInside(markerId: string): boolean;
    objectiveComplete(id: string): boolean;
    groupDefeated(id: string): boolean;
    interactableComplete(id: string): boolean;
}

function triggerConditionMet(
    mission: MissionStageDefinition,
    trigger: MissionTriggerDefinition,
    context: TriggerContext,
): boolean {
    switch (trigger.type) {
        case 'ON_ENTER_ZONE':
            return Boolean(trigger.sourceId && context.commanderInside(trigger.sourceId));
        case 'ON_OBJECTIVE_COMPLETE':
            return Boolean(trigger.sourceId && context.objectiveComplete(trigger.sourceId));
        case 'ON_GROUP_DEFEATED':
            return Boolean(trigger.sourceId && context.groupDefeated(trigger.sourceId));
        case 'ON_INTERACT':
            return Boolean(
                trigger.sourceId
                && mission.interactables.some(
                    (interactable) => interactable.id === trigger.sourceId,
                )
                && context.interactableComplete(trigger.sourceId),
            );
        case 'ON_STAGE_START':
            return false;
    }
}

function objectiveTarget(objective: MissionObjectiveDefinition): number {
    if (objective.type === 'COLLECT_ITEM') {
        return objective.count ?? 1;
    }
    if (objective.type === 'SURVIVE_TIME') {
        return objective.durationSeconds ?? 1;
    }
    return 1;
}

function formatObjectiveProgress(progress: number, target: number): string {
    const precision = target < 10 && !Number.isInteger(progress) ? 1 : 0;
    return `${progress.toFixed(precision)}/${target.toFixed(precision)}`;
}

function createViewStage(mission: MissionStageDefinition): StageDefinition {
    const markerNames = Object.keys(mission.map.markers);
    const playerCommand = markerNames.indexOf('player_command') >= 0
        ? 'player_command'
        : mission.playerSpawn;
    const bossSpawn = markerNames.indexOf('boss_spawn') >= 0
        ? 'boss_spawn'
        : (markerNames.find((name) => name.indexOf('enemy') >= 0) ?? mission.playerSpawn);
    return new StageDefinition(
        mission.stageId,
        mission.displayName,
        mission.mapId,
        mission.playerSpawn,
        playerCommand,
        automaticStageRoles(mission.deployment.baseCapacity),
        [],
        bossSpawn,
        null,
        mission.navigation,
        mission.map,
    );
}

function automaticStageRoles(capacity: number): StageMinionRole[] {
    const roles: StageMinionRole[] = ['ASSAULT', 'CANNON', 'MISSILE', 'LASER'];
    return Array.from(
        { length: Math.max(0, Math.floor(capacity)) },
        (_, index) => roles[index % roles.length],
    );
}
