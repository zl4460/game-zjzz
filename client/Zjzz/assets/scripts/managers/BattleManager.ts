import { BattleEventModel } from '../models/BattleEventModel';
import { BattlePlayerInput } from '../models/BattleInputModel';
import { BattleResultModel } from '../models/BattleResultModel';
import {
    BattleMode,
    BattlefieldModel,
} from '../models/BattlefieldModel';
import { BattleUnitModel } from '../models/BattleUnitModel';
import { BattleAiManager } from './BattleAiManager';
import { BattleQueryManager } from './BattleQueryManager';
import { CombatManager } from './CombatManager';
import { FormationManager } from './FormationManager';
import { FormationCommand } from '../models/SquadModel';
import {
    PlayerCommanderLoadout,
    UnitManager,
} from './UnitManager';
import { StageDefinition } from '../models/StageModel';
import { NavigationManager } from './NavigationManager';

export const CAMPAIGN_WAVE_COUNT = 3;
const WAVE_INTERMISSION_SECONDS = 1.6;

/**
 * 战斗总管理类。
 * STRESS 保留 124 单位压测。
 * @deprecated 正式关卡统一使用 MissionBattleManager；CAMPAIGN 分支仅用于旧回归，
 * 新功能不得再依赖。
 */
export class BattleManager {
    private field: BattlefieldModel | null = null;
    private query = new BattleQueryManager();
    private formation = new FormationManager();
    private ai = new BattleAiManager(this.query, this.formation);
    private combat = new CombatManager();
    private readonly units = new UnitManager();
    private navigation: NavigationManager | null = null;

    constructor(
        readonly mode: BattleMode = 'STRESS',
        private readonly playerLoadout?: PlayerCommanderLoadout,
        readonly stage: StageDefinition | null = null,
    ) {
        this.reset();
    }

    get battlefield(): BattlefieldModel {
        if (!this.field) {
            throw new Error('战场尚未初始化');
        }
        return this.field;
    }

    get result(): BattleResultModel | null {
        return this.field?.result ?? null;
    }

    get formationCommand(): FormationCommand {
        return this.ai.playerCommand;
    }

    get navigationManager(): NavigationManager | null {
        return this.navigation;
    }

    setFormationCommand(command: FormationCommand): void {
        this.ai.setPlayerCommand(this.battlefield, command);
    }

    reset(): void {
        this.field = new BattlefieldModel();
        this.field.mode = this.mode;
        this.field.stage = this.stage;
        this.query = new BattleQueryManager();
        this.formation = new FormationManager();
        this.combat = new CombatManager();
        if (this.stage) {
            this.formation.setWorldBounds(this.stage.map.world);
            this.navigation = new NavigationManager(this.stage);
        } else {
            this.navigation = null;
        }
        this.ai = new BattleAiManager(this.query, this.formation, this.navigation);

        if (this.mode === 'STRESS') {
            this.registerUnits(this.units.createStressArmies());
            this.formation.assignInitialPositions([...this.field.units.values()]);
        } else {
            this.field.waveNumber = 1;
            this.field.waveCount = CAMPAIGN_WAVE_COUNT;
            this.field.waveState = 'FIGHTING';
            const playerUnits = this.units.createCampaignPlayerArmy(
                this.playerLoadout,
                this.stage ?? undefined,
            );
            this.registerUnits(playerUnits);
            this.formation.assignInitialPositions(playerUnits);
            this.snapUnitsToNavigation(playerUnits);
            this.registerUnits(this.units.createCampaignWave(1, this.stage ?? undefined));
        }
        this.query.rebuild(this.field.aliveUnits);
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
        field.elapsedSeconds += deltaSeconds;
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
        if (field.mode === 'CAMPAIGN') {
            this.advanceCampaign(field, deltaSeconds);
        }
        this.resolveResult(field);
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
            let moved = true;
            if (this.navigation) {
                moved = this.navigation.moveByDirection(
                    commander.position,
                    moveX,
                    moveY,
                    commander.moveSpeed * deltaSeconds,
                    commander.radius,
                );
            } else {
                commander.position.x += moveX * commander.moveSpeed * deltaSeconds;
                commander.position.y += moveY * commander.moveSpeed * deltaSeconds;
                commander.position.x = Math.max(-640, Math.min(640, commander.position.x));
                commander.position.y = Math.max(-330, Math.min(330, commander.position.y));
            }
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

    private advanceCampaign(
        field: BattlefieldModel,
        deltaSeconds: number,
    ): void {
        if (field.waveState === 'CLEARED') {
            field.waveCountdown = Math.max(0, field.waveCountdown - deltaSeconds);
            if (field.waveCountdown <= 0) {
                field.waveNumber += 1;
                field.waveState = 'FIGHTING';
                this.registerUnits(this.units.createCampaignWave(
                    field.waveNumber,
                    this.stage ?? undefined,
                ));
            }
            return;
        }
        if (field.waveState !== 'FIGHTING') {
            return;
        }
        const enemiesAlive = field.aliveUnits.some(
            (unit) => unit.faction === 'ENEMY',
        );
        if (enemiesAlive) {
            return;
        }
        if (field.waveNumber < CAMPAIGN_WAVE_COUNT) {
            field.waveState = 'CLEARED';
            field.waveCountdown = WAVE_INTERMISSION_SECONDS;
            return;
        }
        field.waveState = 'BOSS';
        this.registerUnits([
            this.units.createCampaignBoss(this.stage ?? undefined),
        ]);
    }

    private registerUnits(units: readonly BattleUnitModel[]): void {
        const field = this.battlefield;
        this.snapUnitsToNavigation(units);
        for (const unit of units) {
            field.units.set(unit.id, unit);
        }
        const squads = this.formation.createSquads([...field.units.values()]);
        for (const [id, squad] of squads) {
            field.squads.set(id, squad);
        }
    }

    private snapUnitsToNavigation(units: readonly BattleUnitModel[]): void {
        if (!this.navigation) {
            return;
        }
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

    private resolveResult(field: BattlefieldModel): void {
        const playerCommander = field.units.get('P-COMMANDER');
        if (!playerCommander) {
            return;
        }
        if (!playerCommander.alive) {
            field.waveState = 'DEFEAT';
            this.finish(
                field,
                'ENEMY',
                '玩家主机甲被摧毁',
            );
            return;
        }
        if (field.mode === 'STRESS') {
            const enemyCommander = field.units.get('E-COMMANDER');
            if (enemyCommander && !enemyCommander.alive) {
                this.finish(
                    field,
                    'PLAYER',
                    '电脑主机甲被摧毁',
                );
            }
            return;
        }
        if (field.waveState !== 'BOSS') {
            return;
        }
        const enemyCommander = field.units.get('E-COMMANDER');
        const boss = field.units.get('E-BOSS');
        if (boss && !boss.alive && enemyCommander && !enemyCommander.alive) {
            field.waveState = 'VICTORY';
            this.finish(
                field,
                'PLAYER',
                '三波敌军与赤焰精英机已全部摧毁',
            );
        }
    }

    private finish(
        field: BattlefieldModel,
        winner: BattleResultModel['winner'],
        reason: string,
    ): void {
        field.projectiles.length = 0;
        field.result = this.createResult(field, winner, reason);
    }

    private createResult(
        field: BattlefieldModel,
        winner: BattleResultModel['winner'],
        reason: string,
    ): BattleResultModel {
        return new BattleResultModel(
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
