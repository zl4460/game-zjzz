import {
    ArmorEquipmentDefinition,
    EffectiveArmorStats,
    EffectiveWeaponStats,
    EquipmentQuality,
    EquipmentSlot,
    EquipmentTier,
    LoadoutChipDefinition,
    LoadoutChipEffect,
    LoadoutCompatibilityIssue,
    LoadoutEffectiveStats,
    LoadoutGrowthSnapshot,
    LoadoutMilestoneSnapshot,
    LoadoutShotDamageResult,
    LoadoutUpgradeCost,
    LoadoutWeaponDefinition,
    MountCapacity,
} from '../models/LoadoutModel';

export const MAX_LOADOUT_LEVEL = 9999;

export const EQUIPMENT_QUALITY_LABELS: Readonly<
    Record<EquipmentQuality, string>
> = Object.freeze({
    STANDARD: '制式',
    IMPROVED: '改良',
    REFINED: '精工',
    ADVANCED: '尖端',
    PROTOTYPE: '原型',
});

const QUALITY_MULTIPLIERS: Readonly<Record<EquipmentQuality, number>> =
    Object.freeze({
        STANDARD: 1,
        IMPROVED: 1.06,
        REFINED: 1.12,
        ADVANCED: 1.20,
        PROTOTYPE: 1.30,
    });

const TIER_MULTIPLIERS: Readonly<Record<EquipmentTier, number>> =
    Object.freeze({
        I: 1,
        II: 1.08,
        III: 1.16,
    });

const MOUNT_RANK: Readonly<Record<MountCapacity, number>> = Object.freeze({
    LIGHT: 1,
    STANDARD: 2,
    HEAVY: 3,
});

const FIXED_UPGRADE_COSTS: Readonly<
    Record<number, Omit<LoadoutUpgradeCost, 'targetLevel'>>
> = Object.freeze({
    2: Object.freeze({ metal: 60, crystal: 0, calibrationChips: 1 }),
    3: Object.freeze({ metal: 120, crystal: 0, calibrationChips: 2 }),
    4: Object.freeze({ metal: 220, crystal: 1, calibrationChips: 4 }),
    5: Object.freeze({ metal: 360, crystal: 3, calibrationChips: 7 }),
});

interface ChipFamilySpec {
    readonly slot: EquipmentSlot;
    readonly family: LoadoutChipDefinition['family'];
    readonly name: string;
    readonly effects: readonly {
        readonly stat: LoadoutChipEffect['stat'];
        readonly values: readonly [number, number, number, number, number];
    }[];
}

const CHIP_FAMILY_SPECS: readonly ChipFamilySpec[] = Object.freeze([
    {
        slot: 'weapon',
        family: 'firepower',
        name: '火力芯片',
        effects: [{
            stat: 'damagePercent',
            values: [0.05, 0.07, 0.10, 0.14, 0.20],
        }],
    },
    {
        slot: 'weapon',
        family: 'rate',
        name: '射速芯片',
        effects: [{
            stat: 'fireRatePercent',
            values: [0.05, 0.07, 0.10, 0.14, 0.20],
        }],
    },
    {
        slot: 'weapon',
        family: 'penetration',
        name: '穿甲芯片',
        effects: [{
            stat: 'penetrationFlat',
            values: [5, 7, 10, 14, 20],
        }],
    },
    {
        slot: 'armor',
        family: 'hp',
        name: '耐久芯片',
        effects: [{
            stat: 'hpPercent',
            values: [0.05, 0.07, 0.10, 0.14, 0.20],
        }],
    },
    {
        slot: 'armor',
        family: 'armor',
        name: '装甲芯片',
        effects: [{
            stat: 'armorRatingFlat',
            values: [6, 9, 13, 17, 25],
        }],
    },
    {
        slot: 'armor',
        family: 'energy',
        name: '能源芯片',
        effects: [
            {
                stat: 'energyCapacityPercent',
                values: [0.06, 0.09, 0.13, 0.17, 0.25],
            },
            {
                stat: 'energyRegenPercent',
                values: [0.03, 0.04, 0.06, 0.08, 0.12],
            },
        ],
    },
]);

const CHIP_QUALITY_ROWS: readonly {
    readonly quality: EquipmentQuality;
    readonly suffix: string;
    readonly label: string;
    readonly index: number;
}[] = Object.freeze([
    { quality: 'STANDARD', suffix: 'common', label: '制式', index: 0 },
    { quality: 'IMPROVED', suffix: 'fine', label: '改良', index: 1 },
    { quality: 'REFINED', suffix: 'rare', label: '精工', index: 2 },
    { quality: 'ADVANCED', suffix: 'advanced', label: '尖端', index: 3 },
    { quality: 'PROTOTYPE', suffix: 'prototype', label: '原型', index: 4 },
]);

function buildChipDefinitions(): readonly LoadoutChipDefinition[] {
    const definitions: LoadoutChipDefinition[] = [];
    for (const family of CHIP_FAMILY_SPECS) {
        for (const quality of CHIP_QUALITY_ROWS) {
            definitions.push(Object.freeze({
                id: `chip-${family.slot}-${family.family}-${quality.suffix}`,
                name: `${family.name}·${quality.label}`,
                slot: family.slot,
                family: family.family,
                quality: quality.quality,
                effects: Object.freeze(
                    family.effects.map((effect) => Object.freeze({
                        stat: effect.stat,
                        value: effect.values[quality.index],
                    })),
                ),
            }));
        }
    }
    return Object.freeze(definitions);
}

const CHIP_DEFINITIONS = buildChipDefinitions();

const CHIPS_BY_ID = new Map<string, LoadoutChipDefinition>(
    CHIP_DEFINITIONS.map((chip) => [chip.id, chip]),
);

export function isEquipmentQuality(value: unknown): value is EquipmentQuality {
    return typeof value === 'string'
        && Object.prototype.hasOwnProperty.call(QUALITY_MULTIPLIERS, value);
}

export function isEquipmentTier(value: unknown): value is EquipmentTier {
    return typeof value === 'string'
        && Object.prototype.hasOwnProperty.call(TIER_MULTIPLIERS, value);
}

export function qualityMultiplier(quality: EquipmentQuality): number {
    return QUALITY_MULTIPLIERS[quality];
}

export function tierMultiplier(tier: EquipmentTier): number {
    return TIER_MULTIPLIERS[tier];
}

export function getLoadoutUpgradeCost(
    targetLevel: number,
): LoadoutUpgradeCost | null {
    if (
        !Number.isInteger(targetLevel)
        || targetLevel < 2
        || targetLevel > MAX_LOADOUT_LEVEL
    ) {
        return null;
    }
    const fixed = FIXED_UPGRADE_COSTS[targetLevel];
    if (fixed) {
        return Object.freeze({ targetLevel, ...fixed });
    }
    const overflowSteps = targetLevel - 5;
    return Object.freeze({
        targetLevel,
        metal: 360 + 100 * overflowSteps + 12 * overflowSteps * overflowSteps,
        crystal: 3 + Math.floor(overflowSteps / 5),
        calibrationChips: 7 + Math.floor((overflowSteps + 1) / 2),
    });
}

export function getLoadoutSocketUnlockLevel(socketIndex: number): number {
    if (socketIndex === 0) {
        return 3;
    }
    if (socketIndex === 1) {
        return 5;
    }
    return -1;
}

export function getLoadoutChipDefinitions(): readonly LoadoutChipDefinition[] {
    return CHIP_DEFINITIONS;
}

export function getLoadoutChipDefinition(
    chipId: string | null | undefined,
): LoadoutChipDefinition | null {
    if (!chipId) {
        return null;
    }
    return CHIPS_BY_ID.get(chipId) ?? null;
}

export function loadoutChipsForSlot(
    slot: EquipmentSlot,
): readonly LoadoutChipDefinition[] {
    return CHIP_DEFINITIONS.filter((chip) => chip.slot === slot);
}

export function loadoutAcceptsChip(
    slot: EquipmentSlot,
    chip: LoadoutChipDefinition | string | null | undefined,
): boolean {
    const definition = typeof chip === 'string'
        ? getLoadoutChipDefinition(chip)
        : chip ?? null;
    return definition !== null && definition.slot === slot;
}

export function resolveLoadoutArmorStats(
    armor: ArmorEquipmentDefinition,
    level: number,
    chipIds: readonly (string | null | undefined)[] = [],
): EffectiveArmorStats {
    const safeLevel = normalizeLevel(level);
    const chips = resolveChipDefinitions('armor', chipIds);
    const intrinsic = qualityMultiplier(armor.quality)
        * tierMultiplier(armor.tier);
    const hpPercent = upgradeBonus(safeLevel, 0.08, 0.022)
        + chipTotal(chips, 'hpPercent');
    const armorFlat = chipTotal(chips, 'armorRatingFlat');
    const energyCapacityPercent = upgradeBonus(safeLevel, 0.03, 0.01)
        + chipTotal(chips, 'energyCapacityPercent');
    const energyRegenPercent = upgradeBonus(safeLevel, 0.03, 0.01)
        + chipTotal(chips, 'energyRegenPercent');

    return Object.freeze({
        maxHp: round2(
            armor.base.maxHp * intrinsic * (1 + hpPercent),
        ),
        armorRating: round2(
            armor.base.armorRating
                * intrinsic
                * (1 + upgradeBonus(safeLevel, 0.04, 0.012))
                + armorFlat,
        ),
        moveSpeed: round2(armor.base.moveSpeed * intrinsic),
        energyCapacity: round2(
            armor.base.energyCapacity
                * intrinsic
                * (1 + energyCapacityPercent),
        ),
        energyRegen: round2(
            armor.base.energyRegen
                * intrinsic
                * (1 + energyRegenPercent),
        ),
    });
}

export function resolveLoadoutWeaponStats(
    weapon: LoadoutWeaponDefinition,
    level: number,
    chipIds: readonly (string | null | undefined)[] = [],
): EffectiveWeaponStats {
    const safeLevel = normalizeLevel(level);
    const chips = resolveChipDefinitions('weapon', chipIds);
    const intrinsic = qualityMultiplier(weapon.quality)
        * tierMultiplier(weapon.tier);
    const damagePercent = upgradeBonus(safeLevel, 0.07, 0.02)
        + chipTotal(chips, 'damagePercent');
    const penetration = weapon.base.penetration
        * intrinsic
        * (1 + upgradeBonus(safeLevel, 0.03, 0.008))
        + chipTotal(chips, 'penetrationFlat');
    const fireRatePercent = chipTotal(chips, 'fireRatePercent');

    return Object.freeze({
        damage: round2(weapon.base.damage * intrinsic * (1 + damagePercent)),
        attackInterval: round2(
            weapon.base.attackInterval / (1 + fireRatePercent),
        ),
        attackRange: weapon.base.attackRange,
        penetration: round2(penetration),
        energyCostPerShot: weapon.base.energyCostPerShot,
        projectileSpeed: weapon.base.projectileSpeed,
        projectileRadius: weapon.base.projectileRadius,
    });
}

export function resolveLoadoutMilestones(
    armor: ArmorEquipmentDefinition | null,
    weapon: LoadoutWeaponDefinition | null,
    growth: LoadoutGrowthSnapshot,
): LoadoutMilestoneSnapshot {
    const armorTier = armor
        ? milestoneTier(growth.slotLevels.armor ?? 1)
        : 0;
    const weaponTier = weapon
        ? milestoneTier(growth.slotLevels.weapon ?? 1)
        : 0;
    return Object.freeze({
        armorTier,
        weaponTier,
        incomingDamageScale: armorTier >= 3 ? 0.92 : 1,
        emergencyShieldRatio: armorTier >= 5 ? 0.20 : 0,
        emergencyShieldSeconds: armorTier >= 5 ? 8 : 0,
        weaponDamageScale: weaponTier >= 3 ? 1.12 : 1,
        everyNthShot: weaponTier >= 5 ? 4 : 0,
        nthShotScale: weaponTier >= 5 ? 1.60 : 1,
    });
}

export function resolveLoadoutStats(
    armor: ArmorEquipmentDefinition,
    weapon: LoadoutWeaponDefinition,
    growth: LoadoutGrowthSnapshot,
): LoadoutEffectiveStats {
    const armorChipIds = growth.itemSockets[armor.id] ?? [null, null];
    const weaponChipIds = growth.itemSockets[weapon.id] ?? [null, null];
    return Object.freeze({
        armor: resolveLoadoutArmorStats(
            armor,
            growth.slotLevels.armor ?? 1,
            armorChipIds,
        ),
        weapon: resolveLoadoutWeaponStats(
            weapon,
            growth.slotLevels.weapon ?? 1,
            weaponChipIds,
        ),
        milestones: resolveLoadoutMilestones(armor, weapon, growth),
    });
}

export function validateLoadoutCompatibility(
    armor: ArmorEquipmentDefinition | null,
    weapon: LoadoutWeaponDefinition | null,
    effectiveArmor: EffectiveArmorStats | null,
): readonly LoadoutCompatibilityIssue[] {
    const issues: LoadoutCompatibilityIssue[] = [];
    if (!armor) {
        issues.push(Object.freeze({
            code: 'ARMOR_REQUIRED',
            message: '需要一个装甲才能出战',
            suggestion: '请先在装甲槽安装一件装甲',
        }));
    } else {
        if (armor.movementType === 'BIPED') {
            issues.push(Object.freeze({
                code: 'UNSUPPORTED_MOVEMENT_TYPE',
                message: '人形装甲的八方向行走图尚未启用',
                suggestion: '当前版本请选择履带、轮式或飞行装甲',
            }));
        }
        if (armor.weaponMountMode !== 'ROTATING') {
            issues.push(Object.freeze({
                code: 'UNSUPPORTED_WEAPON_MOUNT_MODE',
                message: '当前版本只执行独立旋转炮塔',
                suggestion: '请选择炮塔模式为独立旋转的装甲',
            }));
        }
    }
    if (!weapon) {
        issues.push(Object.freeze({
            code: 'WEAPON_REQUIRED',
            message: '需要一门武器才能出战',
            suggestion: '请先在武器槽安装一件武器',
        }));
    }
    if (armor && weapon && MOUNT_RANK[weapon.requiredMount] > MOUNT_RANK[armor.mountCapacity]) {
        issues.push(Object.freeze({
            code: 'MOUNT_TOO_LOW',
            message: `${weapon.name}需要${mountLabel(weapon.requiredMount)}炮塔座，`
                + `当前装甲只能承载${mountLabel(armor.mountCapacity)}武器`,
            suggestion: '请更换更高承载等级的装甲，或改用更低承载要求的武器',
        }));
    }
    if (
        armor
        && weapon
        && effectiveArmor
        && weapon.base.energyCostPerShot > effectiveArmor.energyCapacity
    ) {
        issues.push(Object.freeze({
            code: 'ENERGY_CAPACITY_TOO_LOW',
            message: `武器单发能耗 ${weapon.base.energyCostPerShot}，`
                + `超过装甲能量上限 ${effectiveArmor.energyCapacity}`,
            suggestion: '请更换能量上限更高的装甲，或改用低能耗武器',
        }));
    }
    return Object.freeze(issues);
}

export function resolveLoadoutShotDamage(input: {
    readonly weapon: EffectiveWeaponStats;
    readonly targetArmor: Pick<EffectiveArmorStats, 'armorRating'>;
    readonly attackerMilestones: LoadoutMilestoneSnapshot;
    readonly defenderMilestones: LoadoutMilestoneSnapshot;
    readonly firedShotNumber: number;
}): LoadoutShotDamageResult {
    const shotNumber = Math.max(1, Math.trunc(input.firedShotNumber));
    let outgoingDamage = input.weapon.damage
        * input.attackerMilestones.weaponDamageScale;
    if (
        input.attackerMilestones.everyNthShot > 0
        && shotNumber % input.attackerMilestones.everyNthShot === 0
    ) {
        outgoingDamage *= input.attackerMilestones.nthShotScale;
    }
    const effectiveArmor = Math.max(
        0,
        input.targetArmor.armorRating - input.weapon.penetration,
    );
    const mitigationRatio = effectiveArmor / (effectiveArmor + 100);
    const afterArmorDamage = outgoingDamage * (1 - mitigationRatio);
    const finalDamage = Math.max(
        1,
        round2(
            afterArmorDamage * input.defenderMilestones.incomingDamageScale,
        ),
    );
    return Object.freeze({
        firedShotNumber: shotNumber,
        outgoingDamage: round2(outgoingDamage),
        effectiveArmor: round2(effectiveArmor),
        mitigationRatio,
        afterArmorDamage: round2(afterArmorDamage),
        finalDamage,
    });
}

function resolveChipDefinitions(
    slot: EquipmentSlot,
    chipIds: readonly (string | null | undefined)[],
): readonly LoadoutChipDefinition[] {
    const resolved: LoadoutChipDefinition[] = [];
    for (const chipId of chipIds) {
        if (!chipId) {
            continue;
        }
        const chip = getLoadoutChipDefinition(chipId);
        if (!chip) {
            throw new Error(`未知芯片：${chipId}`);
        }
        if (chip.slot !== slot) {
            throw new Error(`芯片 ${chipId} 不能嵌入 ${slot} 装备`);
        }
        resolved.push(chip);
    }
    return resolved;
}

function chipTotal(
    chips: readonly LoadoutChipDefinition[],
    stat: LoadoutChipEffect['stat'],
): number {
    let total = 0;
    for (const chip of chips) {
        for (const effect of chip.effects) {
            if (effect.stat === stat) {
                total += effect.value;
            }
        }
    }
    return total;
}

function normalizeLevel(level: number): number {
    if (!Number.isFinite(level)) {
        return 1;
    }
    return Math.max(1, Math.min(MAX_LOADOUT_LEVEL, Math.trunc(level)));
}

function upgradeBonus(
    level: number,
    earlyRate: number,
    overflowRate: number,
): number {
    const earlySteps = Math.min(level - 1, 4);
    const overflowSteps = Math.max(0, level - 5);
    return earlySteps * earlyRate + overflowSteps * overflowRate;
}

function milestoneTier(level: number): 0 | 3 | 5 {
    const safeLevel = normalizeLevel(level);
    if (safeLevel >= 5) {
        return 5;
    }
    if (safeLevel >= 3) {
        return 3;
    }
    return 0;
}

function mountLabel(capacity: MountCapacity): string {
    switch (capacity) {
        case 'LIGHT':
            return '轻型';
        case 'STANDARD':
            return '标准';
        case 'HEAVY':
            return '重型';
    }
}

function round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
