import {
    ArmorEquipmentDefinition,
    EffectiveArmorStats,
    EffectiveWeaponStats,
    LoadoutDirection,
    LoadoutEffectiveStats,
    LoadoutMilestoneSnapshot,
    LoadoutShotDamageResult,
    LoadoutWeaponDefinition,
} from './LoadoutModel';
import {
    resolveLoadoutShotDamage,
} from '../managers/LoadoutRules';

export const LOADOUT_DIRECTION_ORDER: readonly LoadoutDirection[] =
    Object.freeze(['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);
export const LOADOUT_SOUTH_RADIANS = -Math.PI / 2;
export const LOADOUT_BATTLE_FRAME_SIZE = 72;
export const LOADOUT_DUST_INTERVAL_SECONDS = 0.18;
export const LOADOUT_WEAPON_ATTACK_RELEASE_SECONDS = 0.5;
export const LOADOUT_WEAPON_DIRECTION_HYSTERESIS_RADIANS = Math.PI / 30;
export type LoadoutArmorFacing = 'FRONT' | 'SIDE' | 'REAR';
export const LOADOUT_FACING_ARMOR_SCALE: Readonly<
    Record<LoadoutArmorFacing, number>
> = Object.freeze({
    FRONT: 1.25,
    SIDE: 1,
    REAR: 0.85,
});

const DIRECTION_STEP = Math.PI / 4;
const NEUTRAL_MILESTONES: LoadoutMilestoneSnapshot = Object.freeze({
    armorTier: 0,
    weaponTier: 0,
    incomingDamageScale: 1,
    emergencyShieldRatio: 0,
    emergencyShieldSeconds: 0,
    weaponDamageScale: 1,
    everyNthShot: 0,
    nthShotScale: 1,
});

export interface LoadoutWorldPoint {
    readonly x: number;
    readonly y: number;
}

export interface LoadoutBattleInput {
    readonly armor: ArmorEquipmentDefinition;
    readonly weapon: LoadoutWeaponDefinition;
    readonly effective: LoadoutEffectiveStats;
}

export interface LoadoutShieldActivation {
    readonly ratio: number;
    readonly seconds: number;
}

export interface LoadoutCombatTelemetry {
    readonly shotsFired: number;
    readonly energySpent: number;
    readonly energyBlockedSeconds: number;
    readonly averageEnergyRatio: number;
    readonly minimumEnergyRatio: number;
    readonly outgoingDamage: number;
    readonly movementDistance: number;
    readonly movingSeconds: number;
    readonly incomingDamage: {
        readonly front: number;
        readonly side: number;
        readonly rear: number;
    };
    readonly incomingHits: {
        readonly front: number;
        readonly side: number;
        readonly rear: number;
    };
}

export function quantizeLoadoutDirection(
    radians: number,
): LoadoutDirection {
    const normalized = normalizePositive(radians + Math.PI / 2);
    const index = Math.round(normalized / DIRECTION_STEP) % 8;
    return LOADOUT_DIRECTION_ORDER[index];
}

export function loadoutDirectionRadians(
    direction: LoadoutDirection,
): number {
    const index = LOADOUT_DIRECTION_ORDER.indexOf(direction);
    return normalizeSigned(-Math.PI / 2 + index * DIRECTION_STEP);
}

export function loadoutWeaponRotationRadians(aimRadians: number): number {
    return normalizeSigned(aimRadians - LOADOUT_SOUTH_RADIANS);
}

export function quantizeLoadoutDirectionWithHysteresis(
    radians: number,
    current: LoadoutDirection,
): LoadoutDirection {
    const currentRadians = loadoutDirectionRadians(current);
    const distance = Math.abs(normalizeSigned(radians - currentRadians));
    if (
        distance
        <= DIRECTION_STEP / 2 + LOADOUT_WEAPON_DIRECTION_HYSTERESIS_RADIANS
    ) {
        return current;
    }
    return quantizeLoadoutDirection(radians);
}

export function loadoutArmorFacing(
    bodyFacingRadians: number,
    incomingDirectionRadians: number,
): LoadoutArmorFacing {
    const relative = normalizeSigned(
        incomingDirectionRadians - bodyFacingRadians,
    );
    const absolute = Math.abs(relative);
    if (absolute >= Math.PI * 3 / 4) {
        return 'FRONT';
    }
    if (absolute <= Math.PI / 4) {
        return 'REAR';
    }
    return 'SIDE';
}

/**
 * 新两槽位主机甲的战斗状态。
 * 车体始终按八方向选帧；武器可按资源模式连续旋转或切换八方向帧。
 */
export class LoadoutCombatModel {
    readonly armorStats: EffectiveArmorStats;
    readonly weaponStats: EffectiveWeaponStats;
    readonly milestones: LoadoutMilestoneSnapshot;

    direction: LoadoutDirection = 'S';
    bodyFacingRadians = LOADOUT_SOUTH_RADIANS;
    weaponAimRadians = LOADOUT_SOUTH_RADIANS;
    weaponAttackActive = false;
    weaponVisualDirection: LoadoutDirection = 'S';
    energy: number;
    shotCount = 0;
    emergencyShieldUsed = false;
    lastIncomingFacing: LoadoutArmorFacing | null = null;

    private dustAccumulator = 0;
    private dustSide = 1;
    private energyBlockedSeconds = 0;
    private energySpent = 0;
    private energySampleSeconds = 0;
    private energyIntegral = 0;
    private minimumEnergy = 0;
    private weaponAttackReleaseSeconds = 0;
    private outgoingDamage = 0;
    private movementDistance = 0;
    private movingSeconds = 0;
    private readonly incomingDamage = {
        front: 0,
        side: 0,
        rear: 0,
    };
    private readonly incomingHits = {
        front: 0,
        side: 0,
        rear: 0,
    };

    constructor(readonly input: LoadoutBattleInput) {
        this.armorStats = input.effective.armor;
        this.weaponStats = input.effective.weapon;
        this.milestones = input.effective.milestones;
        this.energy = input.effective.armor.energyCapacity;
        this.minimumEnergy = this.energy;
    }

    get maxEnergy(): number {
        return this.armorStats.energyCapacity;
    }

    get canFire(): boolean {
        return this.energy + 0.0001 >= this.weaponStats.energyCostPerShot;
    }

    get weaponRotationRadians(): number {
        if (this.input.weapon.visual.renderMode === 'EIGHT_DIR') {
            return 0;
        }
        return loadoutWeaponRotationRadians(this.weaponAimRadians);
    }

    get weaponDirection(): LoadoutDirection {
        return this.weaponVisualDirection;
    }

    setMovementVector(x: number, y: number): boolean {
        if (Math.hypot(x, y) <= 0.0001) {
            return false;
        }
        const radians = Math.atan2(y, x);
        this.direction = quantizeLoadoutDirection(radians);
        this.bodyFacingRadians = loadoutDirectionRadians(this.direction);
        if (!this.weaponAttackActive) {
            this.weaponAimRadians = this.bodyFacingRadians;
            this.weaponVisualDirection = this.direction;
        }
        return true;
    }

    aimAt(origin: LoadoutWorldPoint, target: LoadoutWorldPoint): number {
        this.weaponAimRadians = Math.atan2(
            target.y - origin.y,
            target.x - origin.x,
        );
        this.weaponVisualDirection = quantizeLoadoutDirectionWithHysteresis(
            this.weaponAimRadians,
            this.weaponVisualDirection,
        );
        this.weaponAttackActive = true;
        this.weaponAttackReleaseSeconds = 0;
        return this.weaponAimRadians;
    }

    tick(
        deltaSeconds: number,
        weaponHasTarget = false,
    ): void {
        if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
            return;
        }
        this.energy = Math.min(
            this.maxEnergy,
            this.energy + this.armorStats.energyRegen * deltaSeconds,
        );
        this.minimumEnergy = Math.min(this.minimumEnergy, this.energy);
        this.energySampleSeconds += deltaSeconds;
        this.energyIntegral += this.energy * deltaSeconds;
        this.updateWeaponAttackState(weaponHasTarget, deltaSeconds);
    }

    beginShot(): number | null {
        if (!this.canFire) {
            return null;
        }
        this.energy = Math.max(
            0,
            this.energy - this.weaponStats.energyCostPerShot,
        );
        this.energySpent += this.weaponStats.energyCostPerShot;
        this.minimumEnergy = Math.min(this.minimumEnergy, this.energy);
        this.shotCount += 1;
        return this.shotCount;
    }

    resolveShotDamage(
        shotNumber: number,
        targetArmorRating: number,
        defenderMilestones: LoadoutMilestoneSnapshot = NEUTRAL_MILESTONES,
    ): LoadoutShotDamageResult {
        return resolveLoadoutShotDamage({
            weapon: this.weaponStats,
            targetArmor: { armorRating: Math.max(0, targetArmorRating) },
            attackerMilestones: this.milestones,
            defenderMilestones,
            firedShotNumber: shotNumber,
        });
    }

    mitigateIncomingDamage(
        rawDamage: number,
        attackerPenetration = 0,
        incomingDirectionRadians?: number,
    ): number {
        const facing = incomingDirectionRadians === undefined
            ? 'SIDE'
            : loadoutArmorFacing(
                this.bodyFacingRadians,
                incomingDirectionRadians,
            );
        if (incomingDirectionRadians !== undefined) {
            this.lastIncomingFacing = facing;
        }
        const facingArmor = this.armorStats.armorRating
            * LOADOUT_FACING_ARMOR_SCALE[facing];
        const effectiveArmor = Math.max(
            0,
            facingArmor - Math.max(0, attackerPenetration),
        );
        const mitigation = effectiveArmor / (effectiveArmor + 100);
        const finalDamage = Math.max(
            1,
            round2(
                rawDamage
                    * (1 - mitigation)
                    * this.milestones.incomingDamageScale,
            ),
        );
        const key = facing.toLowerCase() as 'front' | 'side' | 'rear';
        this.incomingDamage[key] += finalDamage;
        this.incomingHits[key] += 1;
        return finalDamage;
    }

    recordEnergyBlocked(deltaSeconds: number): void {
        if (Number.isFinite(deltaSeconds) && deltaSeconds > 0) {
            this.energyBlockedSeconds += deltaSeconds;
        }
    }

    recordOutgoingDamage(amount: number): void {
        if (Number.isFinite(amount) && amount > 0) {
            this.outgoingDamage += amount;
        }
    }

    recordMovement(distance: number, deltaSeconds: number): void {
        if (Number.isFinite(distance) && distance > 0) {
            this.movementDistance += distance;
        }
        if (Number.isFinite(deltaSeconds) && deltaSeconds > 0) {
            this.movingSeconds += deltaSeconds;
        }
    }

    telemetrySnapshot(): LoadoutCombatTelemetry {
        const averageEnergy = this.energySampleSeconds > 0
            ? this.energyIntegral / this.energySampleSeconds
            : this.energy;
        const maximum = Math.max(1, this.maxEnergy);
        return {
            shotsFired: this.shotCount,
            energySpent: round2(this.energySpent),
            energyBlockedSeconds: round2(this.energyBlockedSeconds),
            averageEnergyRatio: round4(averageEnergy / maximum),
            minimumEnergyRatio: round4(this.minimumEnergy / maximum),
            outgoingDamage: round2(this.outgoingDamage),
            movementDistance: round2(this.movementDistance),
            movingSeconds: round2(this.movingSeconds),
            incomingDamage: {
                front: round2(this.incomingDamage.front),
                side: round2(this.incomingDamage.side),
                rear: round2(this.incomingDamage.rear),
            },
            incomingHits: { ...this.incomingHits },
        };
    }

    tryActivateEmergencyShield(
        hp: number,
        maxHp: number,
    ): LoadoutShieldActivation | null {
        if (
            this.emergencyShieldUsed
            || this.milestones.emergencyShieldRatio <= 0
            || this.milestones.emergencyShieldSeconds <= 0
            || maxHp <= 0
            || hp <= 0
            || hp / maxHp >= 0.35
        ) {
            return null;
        }
        this.emergencyShieldUsed = true;
        return {
            ratio: this.milestones.emergencyShieldRatio,
            seconds: this.milestones.emergencyShieldSeconds,
        };
    }

    nextDustPoint(position: LoadoutWorldPoint, deltaSeconds: number): LoadoutWorldPoint | null {
        if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
            return null;
        }
        this.dustAccumulator += deltaSeconds;
        if (this.dustAccumulator < LOADOUT_DUST_INTERVAL_SECONDS) {
            return null;
        }
        this.dustAccumulator %= LOADOUT_DUST_INTERVAL_SECONDS;
        const footprint = this.footprintWorldRadius;
        const forwardX = Math.cos(this.bodyFacingRadians);
        const forwardY = Math.sin(this.bodyFacingRadians);
        const sideX = -forwardY;
        const sideY = forwardX;
        const side = this.dustSide;
        this.dustSide *= -1;
        return {
            x: position.x
                - forwardX * footprint * 0.72
                + sideX * footprint * 0.42 * side,
            y: position.y
                - forwardY * footprint * 0.72
                + sideY * footprint * 0.42 * side,
        };
    }

    muzzlePoint(position: LoadoutWorldPoint): LoadoutWorldPoint {
        const armorVisual = this.input.armor.visual;
        const weaponVisual = this.input.weapon.visual;
        const turretX = (
            armorVisual.turretPivot.x - armorVisual.bodyPivot.x
        ) * LOADOUT_BATTLE_FRAME_SIZE;
        const turretY = (
            armorVisual.turretPivot.y - armorVisual.bodyPivot.y
        ) * LOADOUT_BATTLE_FRAME_SIZE;
        const weaponScale = LOADOUT_BATTLE_FRAME_SIZE
            / weaponVisual.frameSize
            * weaponVisual.displayScale;
        const muzzleOffset = weaponVisual.renderMode === 'EIGHT_DIR'
            ? weaponVisual.directionMuzzleOffsets?.[this.weaponDirection]
                ?? weaponVisual.muzzleOffset
            : weaponVisual.muzzleOffset;
        const rotated = weaponVisual.renderMode === 'EIGHT_DIR'
            ? {
                x: muzzleOffset.x * weaponScale,
                y: muzzleOffset.y * weaponScale,
            }
            : rotateVector(
                muzzleOffset.x * weaponScale,
                muzzleOffset.y * weaponScale,
                this.weaponRotationRadians,
            );
        return {
            x: position.x + turretX + rotated.x,
            y: position.y + turretY + rotated.y,
        };
    }

    get footprintWorldRadius(): number {
        return this.input.armor.visual.footprintRadius
            * LOADOUT_BATTLE_FRAME_SIZE
            / this.input.armor.visual.frameWidth;
    }

    private updateWeaponAttackState(
        weaponHasTarget: boolean,
        deltaSeconds: number,
    ): void {
        if (weaponHasTarget) {
            this.weaponAttackActive = true;
            this.weaponAttackReleaseSeconds = 0;
            return;
        }
        if (!this.weaponAttackActive) {
            this.weaponAimRadians = this.bodyFacingRadians;
            this.weaponVisualDirection = this.direction;
            return;
        }
        this.weaponAttackReleaseSeconds += deltaSeconds;
        if (
            this.weaponAttackReleaseSeconds
            < LOADOUT_WEAPON_ATTACK_RELEASE_SECONDS
        ) {
            return;
        }
        this.weaponAttackActive = false;
        this.weaponAttackReleaseSeconds = 0;
        this.weaponAimRadians = this.bodyFacingRadians;
        this.weaponVisualDirection = this.direction;
    }
}

function rotateVector(
    x: number,
    y: number,
    radians: number,
): LoadoutWorldPoint {
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return {
        x: x * cosine - y * sine,
        y: x * sine + y * cosine,
    };
}

function normalizePositive(radians: number): number {
    const fullCircle = Math.PI * 2;
    const normalized = radians % fullCircle;
    return normalized < 0 ? normalized + fullCircle : normalized;
}

function normalizeSigned(radians: number): number {
    const fullCircle = Math.PI * 2;
    let normalized = radians % fullCircle;
    if (normalized > Math.PI) {
        normalized -= fullCircle;
    } else if (normalized < -Math.PI) {
        normalized += fullCircle;
    }
    return normalized;
}

function round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4(value: number): number {
    return Math.round((value + Number.EPSILON) * 10000) / 10000;
}
