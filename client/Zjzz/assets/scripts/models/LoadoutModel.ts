export type EquipmentSlot = 'armor' | 'weapon';

export type EquipmentQuality =
    | 'STANDARD'
    | 'IMPROVED'
    | 'REFINED'
    | 'ADVANCED'
    | 'PROTOTYPE';

export type EquipmentTier = 'I' | 'II' | 'III';

export type ArmorMovementType = 'TRACKED' | 'WHEELED' | 'FLYING' | 'BIPED';

export type WeaponMountMode = 'ROTATING' | 'FIXED_EIGHT_DIR';

export type LoadoutWeaponRenderMode = 'ROTATING' | 'EIGHT_DIR';

export type MountCapacity = 'LIGHT' | 'STANDARD' | 'HEAVY';

export type LoadoutDirection =
    | 'S'
    | 'SE'
    | 'E'
    | 'NE'
    | 'N'
    | 'NW'
    | 'W'
    | 'SW';

export type LoadoutAssetState = 'PLANNED' | 'READY';

export type LoadoutWeaponKind =
    | 'BULLET'
    | 'SHELL'
    | 'MISSILE'
    | 'LASER'
    | 'ENERGY'
    | 'FLAME';

export type LoadoutChipFamily =
    | 'firepower'
    | 'rate'
    | 'penetration'
    | 'hp'
    | 'armor'
    | 'energy';

export type LoadoutChipStat =
    | 'damagePercent'
    | 'fireRatePercent'
    | 'penetrationFlat'
    | 'hpPercent'
    | 'armorRatingFlat'
    | 'energyCapacityPercent'
    | 'energyRegenPercent';

export interface ArmorBaseStats {
    readonly maxHp: number;
    readonly armorRating: number;
    readonly moveSpeed: number;
    readonly energyCapacity: number;
    readonly energyRegen: number;
}

export interface WeaponBaseStats {
    readonly damage: number;
    readonly attackInterval: number;
    readonly attackRange: number;
    readonly penetration: number;
    readonly energyCostPerShot: number;
    readonly projectileSpeed: number;
    readonly projectileRadius: number;
}

export interface LoadoutVisualPoint {
    readonly x: number;
    readonly y: number;
}

export interface ArmorVisualDefinition {
    readonly assetState: LoadoutAssetState;
    readonly displaySouth: string;
    readonly eightDirectionAtlas: string;
    readonly directionFrames: Readonly<Record<LoadoutDirection, string>>;
    readonly directionOrder: readonly LoadoutDirection[];
    readonly frameWidth: number;
    readonly frameHeight: number;
    readonly bodyPivot: LoadoutVisualPoint;
    readonly turretPivot: LoadoutVisualPoint;
    readonly footprintRadius: number;
}

export interface LoadoutWeaponVisualDefinition {
    readonly assetState: LoadoutAssetState;
    readonly renderMode: LoadoutWeaponRenderMode;
    readonly southSprite: string;
    readonly eightDirectionAtlas: string | null;
    readonly directionFrames: Readonly<
        Record<LoadoutDirection, string>
    > | null;
    readonly directionOrder: readonly LoadoutDirection[] | null;
    readonly directionMuzzleOffsets: Readonly<
        Record<LoadoutDirection, LoadoutVisualPoint>
    > | null;
    readonly frameSize: number;
    readonly pivot: LoadoutVisualPoint;
    readonly muzzleOffset: LoadoutVisualPoint;
    readonly displayScale: number;
}

export interface ArmorEquipmentDefinition {
    readonly id: string;
    readonly kind: 'ARMOR';
    readonly name: string;
    readonly quality: EquipmentQuality;
    readonly tier: EquipmentTier;
    readonly movementType: ArmorMovementType;
    readonly weaponMountMode: WeaponMountMode;
    readonly mountCapacity: MountCapacity;
    readonly base: ArmorBaseStats;
    readonly visual: ArmorVisualDefinition;
}

export interface LoadoutWeaponDefinition {
    readonly id: string;
    readonly kind: 'WEAPON';
    readonly name: string;
    readonly quality: EquipmentQuality;
    readonly tier: EquipmentTier;
    readonly weaponKind: LoadoutWeaponKind;
    readonly requiredMount: MountCapacity;
    readonly base: WeaponBaseStats;
    readonly visual: LoadoutWeaponVisualDefinition;
}

export interface LoadoutEquipmentCatalogJson {
    readonly version: string;
    readonly armors: readonly ArmorEquipmentDefinition[];
    readonly weapons: readonly LoadoutWeaponDefinition[];
}

export interface LoadoutSelection {
    readonly armorId: string | null;
    readonly weaponId: string | null;
}

export interface LoadoutGrowthSnapshot {
    readonly slotLevels: Readonly<Partial<Record<EquipmentSlot, number>>>;
    readonly itemSockets: Readonly<
        Record<string, readonly [string | null, string | null]>
    >;
}

export interface LoadoutChipEffect {
    readonly stat: LoadoutChipStat;
    readonly value: number;
}

export interface LoadoutChipDefinition {
    readonly id: string;
    readonly name: string;
    readonly slot: EquipmentSlot;
    readonly family: LoadoutChipFamily;
    readonly quality: EquipmentQuality;
    readonly effects: readonly LoadoutChipEffect[];
}

export interface LoadoutUpgradeCost {
    readonly targetLevel: number;
    readonly metal: number;
    readonly crystal: number;
    readonly calibrationChips: number;
}

export interface EffectiveArmorStats {
    readonly maxHp: number;
    readonly armorRating: number;
    readonly moveSpeed: number;
    readonly energyCapacity: number;
    readonly energyRegen: number;
}

export interface EffectiveWeaponStats {
    readonly damage: number;
    readonly attackInterval: number;
    readonly attackRange: number;
    readonly penetration: number;
    readonly energyCostPerShot: number;
    readonly projectileSpeed: number;
    readonly projectileRadius: number;
}

export interface LoadoutMilestoneSnapshot {
    readonly armorTier: 0 | 3 | 5;
    readonly weaponTier: 0 | 3 | 5;
    readonly incomingDamageScale: number;
    readonly emergencyShieldRatio: number;
    readonly emergencyShieldSeconds: number;
    readonly weaponDamageScale: number;
    readonly everyNthShot: number;
    readonly nthShotScale: number;
}

export interface LoadoutEffectiveStats {
    readonly armor: EffectiveArmorStats;
    readonly weapon: EffectiveWeaponStats;
    readonly milestones: LoadoutMilestoneSnapshot;
}

export interface LoadoutCompatibilityIssue {
    readonly code: string;
    readonly message: string;
    readonly suggestion: string;
}

export interface LoadoutShotDamageResult {
    readonly firedShotNumber: number;
    readonly outgoingDamage: number;
    readonly effectiveArmor: number;
    readonly mitigationRatio: number;
    readonly afterArmorDamage: number;
    readonly finalDamage: number;
}
