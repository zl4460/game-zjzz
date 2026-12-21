import {
    BattlePoint,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import { BattleMath } from '../utils/BattleMath';
import { BattleQueryManager } from './BattleQueryManager';
import { FormationManager } from './FormationManager';
import { FormationCommand } from '../models/SquadModel';
import { NavigationManager } from './NavigationManager';

export const PLAYER_MINION_FOLLOW_RANGE = 400;
export const PLAYER_MINION_ALERT_RANGE = 800;
export const PLAYER_MINION_SWARM_SETTLE_RADIUS = 28;
export const PLAYER_MINION_SWARM_REGROUP_RADIUS = 76;
export const PLAYER_MINION_CHASE_RANGE = 440;
export const PLAYER_MINION_STUCK_SECONDS = 0.7;

/**
 * WarTest 自动战斗 AI：主机甲推进，己方小兵围绕玩家主机甲警戒和归队。
 */
export class BattleAiManager {
    private focusTargetId: string | null = null;
    private readonly holdPositions = new Map<string, BattlePoint>();
    private readonly rallyPositions = new Map<string, BattlePoint>();
    private readonly lastPositions = new Map<string, BattlePoint>();
    private readonly stuckSeconds = new Map<string, number>();
    private readonly recoverySide = new Map<string, number>();

    constructor(
        private readonly query: BattleQueryManager,
        private readonly formation: FormationManager,
        private readonly navigation: NavigationManager | null = null,
    ) {}

    get playerCommand(): FormationCommand {
        return this.formation.currentPlayerCommand;
    }

    setPlayerCommand(field: BattlefieldModel, command: FormationCommand): void {
        this.formation.setPlayerCommand(command);
        this.focusTargetId = null;
        this.query.rebuild(field.aliveUnits);
        const commander = field.units.get('P-COMMANDER');
        if (!commander?.alive) {
            return;
        }
        if (command === 'HOLD') {
            this.capturePlayerPositions(field, this.holdPositions);
        } else if (command === 'RALLY') {
            this.captureRallyPositions(field, commander);
        } else if (command === 'FOCUS') {
            this.focusTargetId = this.selectFocusTarget(field, commander)?.id ?? null;
        }
    }

    update(
        field: BattlefieldModel,
        deltaSeconds: number,
        skippedCommanderId: string | null = null,
    ): void {
        const playerCommander = field.units.get('P-COMMANDER');
        if (this.playerCommand === 'FOCUS' && playerCommander?.alive) {
            this.refreshFocusTarget(field, playerCommander);
        }
        const playerAlertEnemies = playerCommander?.alive
            ? this.collectAlertEnemies(field, playerCommander)
            : [];
        for (const unit of field.units.values()) {
            if (!unit.alive) {
                continue;
            }
            if (unit.id === skippedCommanderId) {
                continue;
            }
            if (unit.isStructure) {
                unit.targetId = null;
                unit.state = 'IDLE';
                continue;
            }
            if (unit.actionLocked) {
                unit.state = 'ATTACK';
                continue;
            }
            if (unit.isCommander) {
                this.updateCommander(field, unit, deltaSeconds);
            } else {
                this.updateMinion(
                    field,
                    unit,
                    deltaSeconds,
                    playerCommander ?? null,
                    playerAlertEnemies,
                );
            }
        }
        this.applySeparation(field);
        this.updateStuckTimers(field, deltaSeconds);
    }

    private updateCommander(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        const enemyFaction = unit.faction === 'PLAYER' ? 'ENEMY' : 'PLAYER';
        const enemyMinionsAlive = [...field.units.values()].some(
            (other) => other.alive
                && other.faction === enemyFaction
                && !other.isCommander
                && !other.isStructure,
        );
        let target = this.validTarget(field, unit, unit.aggroRange * 1.3);
        if (!target) {
            target = enemyMinionsAlive
                ? this.query.findNearestEnemy(
                    unit,
                    unit.aggroRange,
                    (candidate) => !candidate.isCommander
                        && !candidate.isStructure,
                )
                : this.query.findNearestEnemy(unit, unit.aggroRange * 1.3);
            unit.targetId = target?.id ?? null;
        }

        if (target) {
            unit.faceTowards(target.position);
            const distance = unit.distanceTo(target);
            if (distance <= unit.attackRange + target.radius) {
                unit.state = 'ATTACK';
                return;
            }
            if (!target.isCommander || !enemyMinionsAlive) {
                unit.state = 'MOVE';
                this.moveTowards(unit, target.position, deltaSeconds);
                return;
            }
        }

        const standoff = field.stage?.commandPost(unit.faction)
            ?? {
                x: unit.faction === 'PLAYER' ? -160 : 160,
                y: 0,
            };
        if (unit.distanceTo(standoff) > 4) {
            unit.state = 'MOVE';
            this.moveTowards(unit, standoff, deltaSeconds);
        } else {
            unit.state = 'IDLE';
        }
    }

    private updateMinion(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
        playerCommander: BattleUnitModel | null,
        playerAlertEnemies: readonly BattleUnitModel[],
    ): void {
        if (unit.faction === 'PLAYER' && playerCommander) {
            this.updatePlayerMinion(
                field,
                unit,
                deltaSeconds,
                playerCommander,
                playerAlertEnemies,
            );
            return;
        }
        let target = this.validTarget(
            field,
            unit,
            Math.max(unit.aggroRange * 1.45, unit.attackRange + 70),
        );
        if (!target) {
            target = this.query.findNearestEnemy(
                unit,
                unit.aggroRange,
                (candidate) => this.targetWithinLeash(unit, candidate),
            );
            unit.targetId = target?.id ?? null;
        }

        if (target) {
            unit.faceTowards(target.position);
            const distance = unit.distanceTo(target);
            if (distance <= unit.attackRange + target.radius) {
                unit.state = 'ATTACK';
                return;
            }
            unit.state = 'MOVE';
            this.moveTowards(unit, target.position, deltaSeconds);
            return;
        }

        if (unit.homePoint) {
            if (this.followRoute(field, unit, deltaSeconds)) {
                return;
            }
            this.returnToHome(unit, deltaSeconds);
            return;
        }

        const commander = field.units.get(
            unit.faction === 'PLAYER'
                ? 'P-COMMANDER'
                : 'E-COMMANDER',
        );
        const followTarget = commander
            ? this.formation.followTargetFor(unit, commander)
            : null;
        if (followTarget) {
            unit.state = 'MOVE';
            this.moveTowards(unit, followTarget, deltaSeconds);
        } else {
            if (this.followRoute(field, unit, deltaSeconds)) {
                return;
            }
            const opposingCommander = field.units.get(
                unit.faction === 'PLAYER'
                    ? 'E-COMMANDER'
                    : 'P-COMMANDER',
            );
            if (opposingCommander?.alive) {
                unit.state = 'MOVE';
                this.moveTowards(unit, opposingCommander.position, deltaSeconds);
            } else {
                unit.state = 'IDLE';
            }
        }
    }

    private updatePlayerMinion(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
        commander: BattleUnitModel,
        alertEnemies: readonly BattleUnitModel[],
    ): void {
        const command = this.playerCommand;
        if (command === 'RALLY') {
            this.updateRallyingMinion(unit, deltaSeconds);
            return;
        }
        if (command === 'HOLD') {
            this.updateHoldingMinion(field, unit, deltaSeconds);
            return;
        }
        if (command === 'FOCUS') {
            this.updateFocusingMinion(
                field,
                unit,
                deltaSeconds,
                commander,
                alertEnemies,
            );
            return;
        }
        if ((this.stuckSeconds.get(unit.id) ?? 0)
            >= PLAYER_MINION_STUCK_SECONDS) {
            this.updateSwarmRecovery(unit, commander, deltaSeconds);
            return;
        }
        let target = this.playerAlertTarget(field, unit, commander);
        if (!target) {
            target = this.nearestAlertEnemy(unit, commander, alertEnemies);
            unit.targetId = target?.id ?? null;
        }

        if (target) {
            unit.faceTowards(target.position);
            const distance = unit.distanceTo(target);
            if (distance <= unit.attackRange + target.radius) {
                unit.state = 'ATTACK';
                return;
            }
            unit.state = 'MOVE';
            this.moveTowards(unit, target.position, deltaSeconds);
            return;
        }

        const followTarget = this.formation.followTargetFor(unit, commander);
        if (followTarget) {
            const commanderDistance = unit.distanceTo(commander);
            const slotDistance = unit.distanceTo(followTarget);
            const regroupRadius = commanderDistance > PLAYER_MINION_FOLLOW_RANGE
                ? PLAYER_MINION_SWARM_REGROUP_RADIUS * 1.5
                : PLAYER_MINION_SWARM_REGROUP_RADIUS;
            if (slotDistance <= PLAYER_MINION_SWARM_SETTLE_RADIUS) {
                unit.state = 'IDLE';
            } else if (slotDistance > 0) {
                unit.state = 'MOVE';
                const speedScale = slotDistance < regroupRadius
                    ? 0.55
                    : 1;
                this.moveTowards(
                    unit,
                    followTarget,
                    deltaSeconds,
                    speedScale,
                );
            } else {
                unit.state = 'IDLE';
            }
        } else {
            unit.state = 'IDLE';
        }
    }

    private updateSwarmRecovery(
        unit: BattleUnitModel,
        commander: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        this.stuckSeconds.set(unit.id, 0);
        unit.targetId = null;
        unit.state = 'MOVE';
        const followTarget = this.formation.followTargetFor(unit, commander)
            ?? commander.position;
        let dx = followTarget.x - unit.position.x;
        let dy = followTarget.y - unit.position.y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.001) {
            dx = commander.position.x - unit.position.x;
            dy = commander.position.y - unit.position.y;
            distance = Math.hypot(dx, dy);
        }
        if (distance < 0.001) {
            unit.state = 'IDLE';
            return;
        }
        const side = this.recoverySide.get(unit.id) ?? 1;
        this.recoverySide.set(unit.id, -side);
        const sideDistance = Math.min(72, Math.max(36, distance * 0.45));
        const sidePoint = {
            x: unit.position.x + (-dy / distance) * sideDistance * side,
            y: unit.position.y + (dx / distance) * sideDistance * side,
        };
        if (
            this.navigation
            && !this.navigation.isPointWalkable(sidePoint, unit.radius)
        ) {
            sidePoint.x = unit.position.x
                + (dy / distance) * sideDistance * side;
            sidePoint.y = unit.position.y
                - (dx / distance) * sideDistance * side;
        }
        if (
            this.navigation
            && !this.navigation.isPointWalkable(sidePoint, unit.radius)
        ) {
            this.moveTowards(unit, commander.position, deltaSeconds);
            return;
        }
        this.moveTowards(unit, sidePoint, deltaSeconds, 0.85);
        if (this.navigation?.isPointWalkable(unit.position, unit.radius) === false) {
            const fallback = this.navigation.nearestWalkablePoint(
                unit.position,
                unit.radius,
            );
            if (fallback) {
                unit.position = fallback;
            }
        }
    }

    private updateRallyingMinion(
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        unit.targetId = null;
        const rallyTarget = this.rallyPositions.get(unit.id);
        if (rallyTarget && unit.distanceTo(rallyTarget) > 2) {
            unit.state = 'MOVE';
            this.moveTowards(unit, rallyTarget, deltaSeconds);
        } else {
            unit.state = 'IDLE';
        }
    }

    private updateHoldingMinion(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        let target = this.validTarget(field, unit, unit.attackRange);
        if (!target) {
            target = this.query.findNearestEnemy(unit, unit.attackRange);
        }
        unit.targetId = target?.id ?? null;
        if (target) {
            unit.faceTowards(target.position);
            unit.state = 'ATTACK';
            return;
        }

        const holdTarget = this.holdPositions.get(unit.id);
        if (holdTarget && unit.distanceTo(holdTarget) > 2) {
            unit.state = 'MOVE';
            this.moveTowards(unit, holdTarget, deltaSeconds);
        } else {
            unit.state = 'IDLE';
        }
    }

    private updateFocusingMinion(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
        commander: BattleUnitModel,
        alertEnemies: readonly BattleUnitModel[],
    ): void {
        this.refreshFocusTarget(field, commander, alertEnemies);
        const focusTarget = this.focusTargetId
            ? field.units.get(this.focusTargetId)
            : null;
        if (focusTarget?.alive) {
            unit.targetId = focusTarget.id;
            unit.faceTowards(focusTarget.position);
            if (unit.distanceTo(focusTarget) <= unit.attackRange + focusTarget.radius) {
                unit.state = 'ATTACK';
            } else {
                unit.state = 'MOVE';
                this.moveTowards(unit, focusTarget.position, deltaSeconds);
            }
            return;
        }

        unit.targetId = null;
        this.returnToFollowSlot(unit, deltaSeconds, commander);
    }

    private returnToFollowSlot(
        unit: BattleUnitModel,
        deltaSeconds: number,
        commander: BattleUnitModel,
    ): void {
        const followTarget = this.formation.followTargetFor(unit, commander);
        if (followTarget && unit.distanceTo(followTarget) > 2) {
            unit.state = 'MOVE';
            this.moveTowards(unit, followTarget, deltaSeconds);
        } else {
            unit.state = 'IDLE';
        }
    }

    private capturePlayerPositions(
        field: BattlefieldModel,
        destination: Map<string, BattlePoint>,
    ): void {
        destination.clear();
        for (const unit of field.units.values()) {
            if (
                unit.faction === 'PLAYER'
                && unit.alive
                && !unit.isCommander
                && !unit.isStructure
            ) {
                destination.set(unit.id, { ...unit.position });
            }
        }
    }

    private captureRallyPositions(
        field: BattlefieldModel,
        commander: BattleUnitModel,
    ): void {
        this.rallyPositions.clear();
        for (const unit of field.units.values()) {
            if (
                unit.faction !== 'PLAYER'
                || !unit.alive
                || unit.isCommander
                || unit.isStructure
            ) {
                continue;
            }
            const target = this.formation.followTargetFor(unit, commander);
            if (target) {
                this.formation.clampToField(target);
                this.rallyPositions.set(unit.id, target);
            }
        }
    }

    private refreshFocusTarget(
        field: BattlefieldModel,
        commander: BattleUnitModel,
        alertEnemies?: readonly BattleUnitModel[],
    ): void {
        const current = this.focusTargetId
            ? field.units.get(this.focusTargetId)
            : null;
        if (
            current?.alive
            && current.faction !== commander.faction
            && commander.distanceTo(current) <= PLAYER_MINION_ALERT_RANGE
        ) {
            return;
        }
        const enemies = alertEnemies ?? this.collectAlertEnemies(field, commander);
        this.focusTargetId = this.nearestAlertEnemy(
            commander,
            commander,
            enemies,
            false,
        )?.id ?? null;
    }

    private selectFocusTarget(
        field: BattlefieldModel,
        commander: BattleUnitModel,
    ): BattleUnitModel | null {
        return this.nearestAlertEnemy(
            commander,
            commander,
            this.collectAlertEnemies(field, commander),
            false,
        );
    }

    private collectAlertEnemies(
        field: BattlefieldModel,
        commander: BattleUnitModel,
    ): BattleUnitModel[] {
        const enemies: BattleUnitModel[] = [];
        for (const unit of field.units.values()) {
            if (!unit.alive || unit.faction === commander.faction) {
                continue;
            }
            if (commander.distanceTo(unit) <= PLAYER_MINION_ALERT_RANGE) {
                enemies.push(unit);
            }
        }
        return enemies;
    }

    private playerAlertTarget(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        commander: BattleUnitModel,
    ): BattleUnitModel | null {
        if (!unit.targetId || unit.distanceTo(commander) > PLAYER_MINION_ALERT_RANGE) {
            unit.targetId = null;
            return null;
        }
        const target = field.units.get(unit.targetId);
        if (
            !target
            || !target.alive
            || target.faction === unit.faction
            || commander.distanceTo(target) > PLAYER_MINION_ALERT_RANGE
        ) {
            unit.targetId = null;
            return null;
        }
        if (
            commander.distanceTo(target) > PLAYER_MINION_CHASE_RANGE
            && unit.distanceTo(target) > unit.attackRange + target.radius
        ) {
            unit.targetId = null;
            return null;
        }
        return target;
    }

    private nearestAlertEnemy(
        unit: BattleUnitModel,
        commander: BattleUnitModel,
        enemies: readonly BattleUnitModel[],
        respectChaseRange = true,
    ): BattleUnitModel | null {
        if (unit.distanceTo(commander) > PLAYER_MINION_ALERT_RANGE) {
            return null;
        }
        let best: BattleUnitModel | null = null;
        let bestScore = Number.POSITIVE_INFINITY;
        for (const enemy of enemies) {
            if (!enemy.alive || enemy.faction === unit.faction) {
                continue;
            }
            if (commander.distanceTo(enemy) > PLAYER_MINION_ALERT_RANGE) {
                continue;
            }
            if (
                respectChaseRange
                && commander.distanceTo(enemy) > PLAYER_MINION_CHASE_RANGE
                && unit.distanceTo(enemy) > unit.attackRange + enemy.radius
            ) {
                continue;
            }
            const missingHpRatio = 1 - enemy.hp / enemy.maxHp;
            const score = unit.distanceTo(enemy) - missingHpRatio * 24;
            if (score < bestScore) {
                best = enemy;
                bestScore = score;
            }
        }
        return best;
    }

    private validTarget(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        maxDistance: number,
    ): BattleUnitModel | null {
        if (!unit.targetId) {
            return null;
        }
        const target = field.units.get(unit.targetId);
        if (
            !target
            || !target.alive
            || unit.distanceTo(target) > maxDistance
            || !this.targetWithinLeash(unit, target)
        ) {
            unit.targetId = null;
            return null;
        }
        return target;
    }

    private targetWithinLeash(
        unit: BattleUnitModel,
        target: BattlePoint | BattleUnitModel,
    ): boolean {
        if (!unit.homePoint || !unit.leashDistance) {
            return true;
        }
        const point = target instanceof BattleUnitModel
            ? target.position
            : target;
        return Math.hypot(
            point.x - unit.homePoint.x,
            point.y - unit.homePoint.y,
        ) <= unit.leashDistance;
    }

    private returnToHome(
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        if (!unit.homePoint) {
            unit.state = 'IDLE';
            return;
        }
        if (unit.distanceTo(unit.homePoint) <= Math.max(4, unit.radius + 2)) {
            unit.state = 'IDLE';
            return;
        }
        unit.state = 'MOVE';
        this.moveTowards(unit, unit.homePoint, deltaSeconds);
    }

    private updateStuckTimers(
        field: BattlefieldModel,
        deltaSeconds: number,
    ): void {
        const activeIds = new Set<string>();
        for (const unit of field.units.values()) {
            if (!unit.alive) {
                this.stuckSeconds.delete(unit.id);
                this.lastPositions.delete(unit.id);
                continue;
            }
            activeIds.add(unit.id);
            const previous = this.lastPositions.get(unit.id);
            if (!previous) {
                this.lastPositions.set(unit.id, { ...unit.position });
                continue;
            }
            const moved = Math.hypot(
                unit.position.x - previous.x,
                unit.position.y - previous.y,
            );
            const minimumMovement = Math.max(
                0.45,
                unit.moveSpeed * deltaSeconds * 0.12,
            );
            if (unit.state === 'MOVE' && moved < minimumMovement) {
                this.stuckSeconds.set(
                    unit.id,
                    (this.stuckSeconds.get(unit.id) ?? 0) + deltaSeconds,
                );
            } else {
                this.stuckSeconds.set(unit.id, 0);
            }
            this.lastPositions.set(unit.id, { ...unit.position });
        }
        for (const id of this.lastPositions.keys()) {
            if (!activeIds.has(id)) {
                this.lastPositions.delete(id);
                this.stuckSeconds.delete(id);
                this.recoverySide.delete(id);
            }
        }
    }

    private moveTowards(
        unit: BattleUnitModel,
        target: BattlePoint,
        deltaSeconds: number,
        speedScale = 1,
    ): void {
        const previousX = unit.position.x;
        const previousY = unit.position.y;
        const next = {
            x: unit.position.x,
            y: unit.position.y,
        };
        let moved = false;
        if (this.navigation) {
            moved = this.navigation.moveTowards(
                next,
                target,
                unit.moveSpeed * deltaSeconds * speedScale,
                unit.radius,
            );
            if (!moved) {
                const angle = Math.atan2(
                    target.y - unit.position.y,
                    target.x - unit.position.x,
                );
                for (const offset of [
                    Math.PI / 2,
                    -Math.PI / 2,
                    Math.PI / 3,
                    -Math.PI / 3,
                ]) {
                    const direction = angle + offset;
                    moved = this.navigation.moveByDirection(
                        next,
                        Math.cos(direction),
                        Math.sin(direction),
                        unit.moveSpeed * deltaSeconds * speedScale * 0.7,
                        unit.radius,
                    );
                    if (moved) {
                        break;
                    }
                }
            }
        } else {
            BattleMath.moveTowards(
                next,
                target,
                unit.moveSpeed * deltaSeconds * speedScale,
            );
            moved = true;
        }
        this.formation.clampToField(next);
        unit.position = next;
        const movedX = next.x - previousX;
        const movedY = next.y - previousY;
        if (unit.loadoutCombat && Math.hypot(movedX, movedY) > 0.001) {
            unit.setMoveFacing(movedX, movedY);
        }
        unit.faceTowards(target);
    }

    private applySeparation(field: BattlefieldModel): void {
        const units = field.aliveUnits;
        const previousPositions = new Map(
            units.map((unit) => [unit.id, { ...unit.position }]),
        );
        for (const unit of units) {
            const neighbors = this.query.nearby(
                unit.position,
                unit.radius + 14,
            );
            for (const other of neighbors) {
                if (other.id <= unit.id || !other.alive) {
                    continue;
                }
                const dx = other.position.x - unit.position.x;
                const dy = other.position.y - unit.position.y;
                const distance = Math.hypot(dx, dy);
                const minimumDistance = unit.radius + other.radius;
                if (distance >= minimumDistance) {
                    continue;
                }
                const safeDistance = Math.max(distance, 0.001);
                const overlap = minimumDistance - safeDistance;
                const nx = distance > 0.001
                    ? dx / distance
                    : Math.cos(this.hashAngle(unit.id));
                const ny = distance > 0.001
                    ? dy / distance
                    : Math.sin(this.hashAngle(unit.id));
                if (unit.actionLocked && other.actionLocked) {
                    continue;
                }
                // 碰撞分离不得改写主机甲位置；玩家输入和自动推进仍可正常移动它。
                const unitImmovable = unit.isStructure || unit.isCommander;
                const otherImmovable = other.isStructure || other.isCommander;
                if (unitImmovable && otherImmovable) {
                    continue;
                }
                if (unitImmovable) {
                    other.position.x += nx * overlap;
                    other.position.y += ny * overlap;
                } else if (otherImmovable) {
                    unit.position.x -= nx * overlap;
                    unit.position.y -= ny * overlap;
                } else if (unit.actionLocked) {
                    other.position.x += nx * overlap;
                    other.position.y += ny * overlap;
                } else if (other.actionLocked) {
                    unit.position.x -= nx * overlap;
                    unit.position.y -= ny * overlap;
                } else {
                    const push = overlap * 0.5;
                    unit.position.x -= nx * push;
                    unit.position.y -= ny * push;
                    other.position.x += nx * push;
                    other.position.y += ny * push;
                }
            }
            this.formation.clampToField(unit.position);
            if (
                this.navigation
                && !this.navigation.isPointWalkable(unit.position, unit.radius)
            ) {
                const previous = previousPositions.get(unit.id);
                if (previous) {
                    unit.position = previous;
                }
            }
        }
        this.query.rebuild(units);
    }

    private followRoute(
        field: BattlefieldModel,
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): boolean {
        const route = field.routeFor(unit);
        if (!route || route.points.length < 2) {
            return false;
        }
        if (unit.routeWaypointIndex >= route.points.length) {
            unit.routeWaypointIndex = 0;
        }
        const target = route.points[unit.routeWaypointIndex];
        if (unit.distanceTo(target) <= Math.max(6, unit.radius + 4)) {
            unit.routeWaypointIndex = (unit.routeWaypointIndex + 1)
                % route.points.length;
        }
        const nextTarget = route.points[unit.routeWaypointIndex];
        unit.state = 'MOVE';
        this.moveTowards(unit, nextTarget, deltaSeconds);
        return true;
    }

    private hashAngle(value: string): number {
        let hash = 0;
        for (let index = 0; index < value.length; index += 1) {
            hash = (hash * 31 + value.charCodeAt(index)) | 0;
        }
        return (Math.abs(hash) % 6283) / 1000;
    }
}
