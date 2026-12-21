import { BattleEventModel } from '../models/BattleEventModel';
import {
    BattleProjectileModel,
} from '../models/BattleProjectileModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import {
    BattlePoint,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import {
    WeaponDefinition,
    WeaponKind,
} from '../models/WeaponModel';
import { BattleMath } from '../utils/BattleMath';
import {
    SLOT_MILESTONE_EFFECTS,
} from '../models/SlotMilestoneModel';

interface PendingDamage {
    target: BattleUnitModel;
    rawDamage: number;
    source: BattleUnitModel;
    weaponKind: WeaponKind;
    incomingDirection?: number;
}

/**
 * 攻击冷却、即时命中小兵、主机甲炮弹和死亡结算。
 */
export class CombatManager {
    private projectileSequence = 0;
    private readonly previousPositions = new Map<string, BattlePoint>();

    update(field: BattlefieldModel, deltaSeconds: number): BattleEventModel[] {
        const events: BattleEventModel[] = [];
        const pendingDamage: PendingDamage[] = [];
        for (const unit of field.units.values()) {
            if (!unit.alive) {
                continue;
            }
            const previous = this.previousPositions.get(unit.id);
            const movedDistance = previous
                ? Math.hypot(
                    unit.position.x - previous.x,
                    unit.position.y - previous.y,
                )
                : 0;
            this.updateLowerCharge(unit, previous, deltaSeconds);
            if (unit.loadoutCombat && movedDistance > 0.01) {
                unit.loadoutCombat.recordMovement(
                    movedDistance,
                    deltaSeconds,
                );
            }
            if (
                unit.loadoutCombat
                && unit.state === 'MOVE'
                && previous
                && movedDistance > 0.01
            ) {
                const dust = unit.loadoutCombat.nextDustPoint(
                    unit.position,
                    deltaSeconds,
                );
                if (dust) {
                    events.push({
                        type: 'TRAIL',
                        faction: unit.faction,
                        position: dust,
                        strength: 0.45,
                        weaponKind: 'BULLET',
                    });
                }
            }
            this.previousPositions.set(unit.id, { ...unit.position });
            this.updateShieldState(unit, deltaSeconds);
            this.updateSupportEffects(unit, deltaSeconds, events);
            unit.cooldown = Math.max(0, unit.cooldown - deltaSeconds);
            unit.hitFlashSeconds = Math.max(0, unit.hitFlashSeconds - deltaSeconds);
            unit.actionLockSeconds = Math.max(
                0,
                unit.actionLockSeconds - deltaSeconds,
            );
            const activeTarget = unit.targetId
                ? field.units.get(unit.targetId)
                : undefined;
            const weaponHasTarget = Boolean(
                activeTarget?.alive
                && unit.distanceTo(activeTarget)
                    <= unit.attackRange + activeTarget.radius,
            );
            unit.tickWeapons(deltaSeconds, weaponHasTarget);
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
                let directDamage: number | undefined;
                if (unit.loadoutCombat) {
                    const shotNumber = unit.loadoutCombat.beginShot();
                    if (shotNumber === null) {
                        unit.loadoutCombat.recordEnergyBlocked(
                            deltaSeconds,
                        );
                        continue;
                    }
                    const targetHasLoadout = target.loadoutCombat;
                    directDamage = unit.loadoutCombat.resolveShotDamage(
                        shotNumber,
                        targetHasLoadout
                            ? targetHasLoadout.armorStats.armorRating
                            : target.armor,
                        targetHasLoadout?.milestones,
                    ).finalDamage;
                }
                weapon.fire(this.weaponCooldownScale(unit, weapon.mountSlot));
                const shot = unit.loadoutCombat
                    ? { damageMultiplier: 1 }
                    : this.resolveShot(unit, weapon.mountSlot);
                this.spawnProjectile(
                    field,
                    unit,
                    target,
                    weapon.definition,
                    shot.damageMultiplier,
                    0,
                    directDamage,
                );
                if (
                    weapon.mountSlot === 'secondaryWeapon'
                    && unit.milestones.secondaryWeapon >= 5
                ) {
                    this.spawnProjectile(
                        field,
                        unit,
                        target,
                        weapon.definition,
                        shot.damageMultiplier
                            * SLOT_MILESTONE_EFFECTS.secondaryExtraShotScale,
                        7,
                    );
                }
                if (
                    weapon.definition.kind === 'LASER'
                    && !unit.loadoutCombat
                ) {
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
                    incomingDirection: Math.atan2(
                        target.position.y - unit.position.y,
                        target.position.x - unit.position.x,
                    ),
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
                hit.incomingDirection,
            );
        }
        return events;
    }

    private spawnProjectile(
        field: BattlefieldModel,
        owner: BattleUnitModel,
        target: BattleUnitModel,
        weapon: WeaponDefinition,
        damageMultiplier: number,
        laneOffset = 0,
        directDamage?: number,
    ): void {
        this.projectileSequence += 1;
        const hitPoint = target.hitPoint();
        const muzzle = this.offsetMuzzle(
            owner.muzzlePoint(weapon.kind),
            hitPoint,
            laneOffset,
        );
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
            damage: directDamage
                ?? owner.attack * weapon.damageScale * damageMultiplier,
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
                            incomingDirection: Math.atan2(
                                target.position.y - owner.position.y,
                                target.position.x - owner.position.x,
                            ),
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
                        incomingDirection: projectile.facingRadians,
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
        incomingDirection?: number,
    ): void {
        if (!target.alive) {
            return;
        }
        let damage: number;
        if (source.loadoutCombat) {
            damage = Math.max(1, rawDamage);
        } else if (target.loadoutCombat) {
            damage = target.loadoutCombat.mitigateIncomingDamage(
                rawDamage,
                0,
                incomingDirection,
            );
        } else {
            damage = Math.max(1, rawDamage - target.armor);
            if (target.milestones.upper >= 3) {
                damage = Math.max(
                    1,
                    damage * SLOT_MILESTONE_EFFECTS.upperDamageScale,
                );
            }
        }
        if (source.loadoutCombat && damage > 0) {
            source.loadoutCombat.recordOutgoingDamage(
                Math.min(damage, target.hp + target.shield),
            );
        }
        if (target.shield > 0 && damage > 0) {
            const absorbed = Math.min(target.shield, damage);
            target.shield -= absorbed;
            damage -= absorbed;
            if (target.shield <= 0) {
                target.shield = 0;
                target.shieldSeconds = 0;
            }
        }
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
            if (target.loadoutCombat) {
                const activation = target.loadoutCombat
                    .tryActivateEmergencyShield(target.hp, target.maxHp);
                if (activation) {
                    target.shield = Math.max(
                        target.shield,
                        target.maxHp * activation.ratio,
                    );
                    target.shieldSeconds = Math.max(
                        target.shieldSeconds,
                        activation.seconds,
                    );
                    events.push({
                        type: 'SHIELD',
                        faction: target.faction,
                        position: hitPoint,
                        strength: 1.25,
                    });
                }
            } else {
                this.tryEmergencyShield(target, events);
            }
            return;
        }
        target.state = 'DEAD';
        target.targetId = null;
        source.kills += 1;
        if (source.milestones.core >= 5) {
            for (const weapon of source.weapons) {
                weapon.cooldown = Math.max(
                    0,
                    weapon.cooldown
                        - SLOT_MILESTONE_EFFECTS.coreKillRefundSeconds,
                );
            }
        }
        events.push({
            type: 'DEATH',
            faction: source.faction,
            position: hitPoint,
            strength: target.isCommander ? 2.8 : 1,
            weaponKind,
        });
    }

    private weaponCooldownScale(
        unit: BattleUnitModel,
        mountSlot: 'primaryWeapon' | 'secondaryWeapon' | null,
    ): number {
        let scale = 1;
        if (unit.milestones.core >= 3) {
            scale *= SLOT_MILESTONE_EFFECTS.coreCooldownScale;
        }
        if (
            mountSlot === 'secondaryWeapon'
            && unit.milestones.secondaryWeapon >= 3
        ) {
            scale *= SLOT_MILESTONE_EFFECTS.secondaryCooldownScale;
        }
        return scale;
    }

    private resolveShot(
        unit: BattleUnitModel,
        mountSlot: 'primaryWeapon' | 'secondaryWeapon' | null,
    ): { damageMultiplier: number } {
        let multiplier = 1;
        if (
            mountSlot === 'primaryWeapon'
            && unit.milestones.primaryWeapon >= 3
        ) {
            multiplier *= SLOT_MILESTONE_EFFECTS.primaryDamageScale;
            if (unit.milestones.primaryWeapon >= 5) {
                unit.primaryShotCount += 1;
                if (unit.primaryShotCount % 4 === 0) {
                    multiplier *= SLOT_MILESTONE_EFFECTS.primaryFourthShotScale;
                }
            }
        }
        if (
            mountSlot === 'secondaryWeapon'
            && unit.milestones.secondaryWeapon >= 3
        ) {
            unit.secondaryShotCount += 1;
        }
        if (unit.milestones.lower >= 5 && unit.lowerChargedShotReady) {
            multiplier *= SLOT_MILESTONE_EFFECTS.lowerChargedShotScale;
            unit.lowerChargedShotReady = false;
            unit.lowerMoveChargeSeconds = 0;
        }
        return { damageMultiplier: multiplier };
    }

    private offsetMuzzle(
        muzzle: BattlePoint,
        target: BattlePoint,
        laneOffset: number,
    ): BattlePoint {
        if (laneOffset === 0) {
            return muzzle;
        }
        const dx = target.x - muzzle.x;
        const dy = target.y - muzzle.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= 0.0001) {
            return muzzle;
        }
        return {
            x: muzzle.x - dy / distance * laneOffset,
            y: muzzle.y + dx / distance * laneOffset,
        };
    }

    private updateLowerCharge(
        unit: BattleUnitModel,
        previous: BattlePoint | undefined,
        deltaSeconds: number,
    ): void {
        if (unit.milestones.lower < 5) {
            return;
        }
        const moved = Boolean(
            previous
            && Math.hypot(
                unit.position.x - previous.x,
                unit.position.y - previous.y,
            ) > 0.001,
        );
        if (moved) {
            unit.lowerMoveChargeSeconds = Math.min(
                SLOT_MILESTONE_EFFECTS.lowerChargeSeconds,
                unit.lowerMoveChargeSeconds + deltaSeconds,
            );
        } else {
            unit.lowerMoveChargeSeconds = Math.max(
                0,
                unit.lowerMoveChargeSeconds - deltaSeconds * 0.5,
            );
        }
        if (
            unit.lowerMoveChargeSeconds
            >= SLOT_MILESTONE_EFFECTS.lowerChargeSeconds
        ) {
            unit.lowerChargedShotReady = true;
        }
    }

    private updateShieldState(
        unit: BattleUnitModel,
        deltaSeconds: number,
    ): void {
        if (unit.shieldSeconds <= 0) {
            return;
        }
        unit.shieldSeconds = Math.max(0, unit.shieldSeconds - deltaSeconds);
        if (unit.shieldSeconds <= 0) {
            unit.shield = 0;
        }
    }

    private tryEmergencyShield(
        target: BattleUnitModel,
        events: BattleEventModel[],
    ): void {
        if (
            target.milestones.upper < 5
            || target.emergencyShieldUsed
            || target.maxHp <= 0
            || target.hp / target.maxHp
                >= SLOT_MILESTONE_EFFECTS.upperEmergencyHpRatio
        ) {
            return;
        }
        target.emergencyShieldUsed = true;
        target.shield = Math.max(
            target.shield,
            target.maxHp * SLOT_MILESTONE_EFFECTS.upperEmergencyShieldRatio,
        );
        target.shieldSeconds = Math.max(
            target.shieldSeconds,
            SLOT_MILESTONE_EFFECTS.upperEmergencyShieldSeconds,
        );
        events.push({
            type: 'SHIELD',
            faction: target.faction,
            position: target.hitPoint(),
            strength: 1.25,
        });
    }

    private updateSupportEffects(
        unit: BattleUnitModel,
        deltaSeconds: number,
        events: BattleEventModel[],
    ): void {
        if (unit.milestones.aux < 3) {
            return;
        }
        const levelFive = unit.milestones.aux >= 5;
        const interval = levelFive
            ? SLOT_MILESTONE_EFFECTS.auxLv5Interval
            : SLOT_MILESTONE_EFFECTS.auxLv3Interval;
        unit.supportPulseSeconds += deltaSeconds;
        while (unit.supportPulseSeconds >= interval) {
            unit.supportPulseSeconds -= interval;
            const wasLow = unit.maxHp > 0
                && unit.hp / unit.maxHp
                    < SLOT_MILESTONE_EFFECTS.auxLv5ShieldHpRatio;
            const heal = Math.round(
                unit.maxHp * (
                    levelFive
                        ? SLOT_MILESTONE_EFFECTS.auxLv5HealRatio
                        : SLOT_MILESTONE_EFFECTS.auxLv3HealRatio
                ),
            );
            const before = unit.hp;
            unit.hp = Math.min(unit.maxHp, unit.hp + heal);
            if (unit.hp > before) {
                events.push({
                    type: 'HEAL',
                    faction: unit.faction,
                    position: unit.hitPoint(),
                    strength: 1,
                });
            }
            if (levelFive && wasLow) {
                unit.shield = Math.max(
                    unit.shield,
                    unit.maxHp * SLOT_MILESTONE_EFFECTS.auxLv5ShieldRatio,
                );
                unit.shieldSeconds = Math.max(
                    unit.shieldSeconds,
                    SLOT_MILESTONE_EFFECTS.auxLv5ShieldSeconds,
                );
                events.push({
                    type: 'SHIELD',
                    faction: unit.faction,
                    position: unit.hitPoint(),
                    strength: 0.9,
                });
            }
        }
    }
}
