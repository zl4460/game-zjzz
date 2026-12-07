import { BattleEventModel } from '../models/BattleEventModel';
import {
    BattleProjectileModel,
} from '../models/BattleProjectileModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import { BattleUnitModel } from '../models/BattleUnitModel';
import {
    WeaponDefinition,
    WeaponKind,
} from '../models/WeaponModel';
import { BattleMath } from '../utils/BattleMath';

interface PendingDamage {
    target: BattleUnitModel;
    rawDamage: number;
    source: BattleUnitModel;
    weaponKind: WeaponKind;
}

/**
 * 攻击冷却、即时命中小兵、主机甲炮弹和死亡结算。
 */
export class CombatManager {
    private projectileSequence = 0;

    update(field: BattlefieldModel, deltaSeconds: number): BattleEventModel[] {
        const events: BattleEventModel[] = [];
        const pendingDamage: PendingDamage[] = [];
        for (const unit of field.units.values()) {
            if (!unit.alive) {
                continue;
            }
            unit.cooldown = Math.max(0, unit.cooldown - deltaSeconds);
            unit.hitFlashSeconds = Math.max(0, unit.hitFlashSeconds - deltaSeconds);
            unit.actionLockSeconds = Math.max(
                0,
                unit.actionLockSeconds - deltaSeconds,
            );
            unit.tickWeapons(deltaSeconds);
            if (unit.actionLocked) {
                unit.state = 'ATTACK';
                continue;
            }
            if (!unit.targetId) {
                continue;
            }
            const target = field.units.get(unit.targetId);
            if (!target || !target.alive) {
                unit.targetId = null;
                continue;
            }
            if (unit.distanceTo(target) > unit.attackRange + target.radius) {
                continue;
            }
            unit.faceTowards(target.position);
            let fired = false;
            for (const weapon of unit.weapons) {
                if (!weapon.ready
                    || unit.distanceTo(target) > weapon.definition.attackRange + target.radius) {
                    continue;
                }
                weapon.fire();
                this.spawnProjectile(field, unit, target, weapon.definition);
                if (weapon.definition.kind === 'LASER') {
                    unit.actionLockSeconds = Math.max(
                        unit.actionLockSeconds,
                        weapon.definition.maxAge,
                    );
                }
                const muzzle = unit.muzzlePoint(weapon.definition.kind);
                events.push({
                    type: 'MUZZLE',
                    faction: unit.faction,
                    position: muzzle,
                    strength: weapon.definition.visual.muzzleScale,
                    weaponKind: weapon.definition.kind,
                });
                fired = true;
            }
            if (fired) {
                unit.cooldown = unit.attackInterval;
            } else if (unit.weapons.length === 0) {
                pendingDamage.push({
                    target,
                    rawDamage: unit.attack,
                    source: unit,
                    weaponKind: 'BULLET',
                });
            }
        }
        this.updateProjectiles(field, deltaSeconds, pendingDamage, events);
        for (const hit of pendingDamage) {
            this.applyDamage(
                hit.target,
                hit.rawDamage,
                hit.source,
                hit.weaponKind,
                events,
            );
        }
        return events;
    }

    private spawnProjectile(
        field: BattlefieldModel,
        owner: BattleUnitModel,
        target: BattleUnitModel,
        weapon: WeaponDefinition,
    ): void {
        this.projectileSequence += 1;
        const muzzle = owner.muzzlePoint(weapon.kind);
        const hitPoint = target.hitPoint();
        field.projectiles.push(new BattleProjectileModel({
            id: `PROJECTILE-${this.projectileSequence}`,
            ownerId: owner.id,
            faction: owner.faction,
            targetId: target.id,
            x: muzzle.x,
            y: muzzle.y,
            targetX: hitPoint.x,
            targetY: hitPoint.y,
            speed: weapon.projectileSpeed,
            maxSpeed: weapon.projectileMaxSpeed,
            acceleration: weapon.projectileAcceleration,
            damage: owner.attack * weapon.damageScale,
            radius: weapon.projectileRadius,
            maxAge: weapon.maxAge,
            kind: weapon.kind,
            weaponId: weapon.id,
            homingTurnRate: weapon.homingTurnRate,
            launchArcDuration: weapon.launchArcDuration,
            launchArcHeight: weapon.launchArcHeight,
            launchForwardDistance: weapon.launchForwardDistance,
            trailInterval: weapon.trailInterval,
        }));
    }

    private updateProjectiles(
        field: BattlefieldModel,
        deltaSeconds: number,
        pendingDamage: PendingDamage[],
        events: BattleEventModel[],
    ): void {
        for (const projectile of field.projectiles) {
            if (!projectile.alive) {
                continue;
            }
            projectile.age += deltaSeconds;
            if (projectile.age > projectile.maxAge) {
                projectile.alive = false;
                continue;
            }
            const target = field.units.get(projectile.targetId);
            if (projectile.kind === 'LASER') {
                if (!projectile.damageApplied) {
                    projectile.damageApplied = true;
                    const owner = field.units.get(projectile.ownerId);
                    if (target?.alive && owner?.alive) {
                        pendingDamage.push({
                            target,
                            rawDamage: projectile.damage,
                            source: owner,
                            weaponKind: projectile.kind,
                        });
                    }
                }
                continue;
            }
            projectile.speed = Math.min(
                projectile.maxSpeed,
                projectile.speed + projectile.acceleration * deltaSeconds,
            );
            if (projectile.launchActive) {
                this.updateLaunchArc(projectile, deltaSeconds);
            } else if (target?.alive) {
                if (projectile.homingTurnRate > 0) {
                    this.steerProjectile(projectile, target, deltaSeconds);
                }
            }
            const arrived = !projectile.launchActive
                && BattleMath.moveTowards(
                    projectile.position,
                    projectile.lastTargetPosition,
                    projectile.speed * deltaSeconds,
                );
            const distanceToTarget = target?.alive
                ? BattleMath.distance(projectile.position, target.position)
                : Number.POSITIVE_INFINITY;
            if (projectile.alive) {
                this.emitTrail(projectile, deltaSeconds, events);
            }
            if (arrived || (target?.alive && distanceToTarget <= target.radius + projectile.radius)) {
                projectile.alive = false;
                const owner = field.units.get(projectile.ownerId);
                if (target?.alive && owner?.alive) {
                    pendingDamage.push({
                        target,
                        rawDamage: projectile.damage,
                        source: owner,
                        weaponKind: projectile.kind,
                    });
                } else if (arrived && projectile.kind === 'MISSILE') {
                    events.push({
                        type: 'HIT',
                        faction: projectile.faction,
                        position: { ...projectile.lastTargetPosition },
                        strength: 0.9,
                        weaponKind: projectile.kind,
                    });
                }
            }
        }
        for (let index = field.projectiles.length - 1; index >= 0; index -= 1) {
            if (!field.projectiles[index].alive) {
                field.projectiles.splice(index, 1);
            }
        }
    }

    private updateLaunchArc(
        projectile: BattleProjectileModel,
        deltaSeconds: number,
    ): void {
        projectile.launchElapsed = Math.min(
            projectile.launchArcDuration,
            projectile.launchElapsed + deltaSeconds,
        );
        const progress = projectile.launchElapsed / projectile.launchArcDuration;
        const climbRatio = projectile.launchClimbDuration
            / projectile.launchArcDuration;
        if (progress < climbRatio) {
            const climbProgress = progress / climbRatio;
            const eased = climbProgress * climbProgress * (3 - 2 * climbProgress);
            projectile.position = {
                x: projectile.launchStart.x
                    + (projectile.launchClimbEnd.x - projectile.launchStart.x) * eased,
                y: projectile.launchStart.y
                    + (projectile.launchClimbEnd.y - projectile.launchStart.y) * eased,
            };
            projectile.facingRadians = Math.PI / 2;
            return;
        }
        if (progress < 1) {
            const turnProgress = (progress - climbRatio) / (1 - climbRatio);
            const eased = turnProgress * turnProgress * (3 - 2 * turnProgress);
            projectile.facingRadians = this.lerpAngle(
                Math.PI / 2,
                projectile.launchTargetAngle,
                eased,
            );
            projectile.position.x += Math.cos(projectile.facingRadians)
                * projectile.speed * deltaSeconds;
            projectile.position.y += Math.sin(projectile.facingRadians)
                * projectile.speed * deltaSeconds;
            projectile.position.y = Math.min(
                projectile.position.y,
                projectile.launchRiseLimit,
            );
            return;
        }
        projectile.launchActive = false;
        projectile.facingRadians = projectile.launchTargetAngle;
    }

    private lerpAngle(
        from: number,
        to: number,
        amount: number,
    ): number {
        let difference = to - from;
        while (difference > Math.PI) {
            difference -= Math.PI * 2;
        }
        while (difference < -Math.PI) {
            difference += Math.PI * 2;
        }
        return from + difference * amount;
    }

    private emitTrail(
        projectile: BattleProjectileModel,
        deltaSeconds: number,
        events: BattleEventModel[],
    ): void {
        if (projectile.kind !== 'MISSILE' || projectile.trailInterval <= 0) {
            return;
        }
        projectile.trailAccumulator += deltaSeconds;
        if (projectile.trailAccumulator < projectile.trailInterval) {
            return;
        }
        projectile.trailAccumulator %= projectile.trailInterval;
        const trailDistance = 11;
        events.push({
            type: 'TRAIL',
            faction: projectile.faction,
            position: {
                x: projectile.position.x
                    - Math.cos(projectile.facingRadians) * trailDistance,
                y: projectile.position.y
                    - Math.sin(projectile.facingRadians) * trailDistance,
            },
            strength: 0.45,
            weaponKind: projectile.kind,
        });
    }

    private steerProjectile(
        projectile: BattleProjectileModel,
        target: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        const desired = Math.atan2(
            target.position.y - projectile.position.y,
            target.position.x - projectile.position.x,
        );
        const current = Math.atan2(
            projectile.lastTargetPosition.y - projectile.position.y,
            projectile.lastTargetPosition.x - projectile.position.x,
        );
        let difference = desired - current;
        while (difference > Math.PI) {
            difference -= Math.PI * 2;
        }
        while (difference < -Math.PI) {
            difference += Math.PI * 2;
        }
        const maxTurn = projectile.homingTurnRate * deltaSeconds;
        const angle = current + Math.max(-maxTurn, Math.min(maxTurn, difference));
        const lookAhead = Math.max(40, projectile.speed * 0.35);
        projectile.lastTargetPosition = {
            x: target.position.x,
            y: target.position.y,
        };
        projectile.lastTargetPosition = {
            x: projectile.position.x + Math.cos(angle) * lookAhead,
            y: projectile.position.y + Math.sin(angle) * lookAhead,
        };
        projectile.facingRadians = angle;
    }

    private applyDamage(
        target: BattleUnitModel,
        rawDamage: number,
        source: BattleUnitModel,
        weaponKind: WeaponKind,
        events: BattleEventModel[],
    ): void {
        if (!target.alive) {
            return;
        }
        const damage = Math.max(1, rawDamage - target.armor);
        target.hp = Math.max(0, target.hp - damage);
        target.hitFlashSeconds = 0.12;
        const hitPoint = target.hitPoint();
        events.push({
            type: 'HIT',
            faction: source.faction,
            position: hitPoint,
            strength: target.isCommander ? 1.2 : 0.8,
            weaponKind,
        });
        if (target.hp > 0) {
            return;
        }
        target.state = 'DEAD';
        target.targetId = null;
        source.kills += 1;
        events.push({
            type: 'DEATH',
            faction: source.faction,
            position: hitPoint,
            strength: target.isCommander ? 2.8 : 1,
            weaponKind,
        });
    }
}
