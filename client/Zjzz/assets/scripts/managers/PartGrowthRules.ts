import {
    ChipDefinition,
    ChipQuality,
    ChipType,
    GrowthSlot,
    PartUpgradeCost,
} from '../models/PartGrowthModel';
import { PartModel } from '../models/PartModel';

export const MAX_SLOT_LEVEL = 9999;
export const CALIBRATION_CHIP_ID = 'calibration_chip';

const UPGRADE_COSTS: readonly PartUpgradeCost[] = [
    { targetLevel: 2, metal: 40, crystal: 0, calibrationChips: 1 },
    { targetLevel: 3, metal: 90, crystal: 0, calibrationChips: 2 },
    { targetLevel: 4, metal: 160, crystal: 1, calibrationChips: 4 },
    { targetLevel: 5, metal: 260, crystal: 3, calibrationChips: 7 },
];

const CHIPS = new Map<string, ChipDefinition>();

function addChipFamily(
    family: string,
    displayName: string,
    type: ChipType,
    stat: ChipDefinition['stat'],
    baseValue: number,
): void {
    addChip(family, displayName, type, stat, baseValue, 'common', '普通', 'COMMON', 1.0);
    addChip(family, displayName, type, stat, baseValue, 'fine', '精良', 'FINE', 1.5);
    addChip(family, displayName, type, stat, baseValue, 'rare', '稀有', 'RARE', 2.0);
}

function addChip(
    family: string,
    displayName: string,
    type: ChipType,
    stat: ChipDefinition['stat'],
    baseValue: number,
    qualitySuffix: string,
    qualityName: string,
    quality: ChipQuality,
    multiplier: number,
): void {
    const id = `chip-${family}-${qualitySuffix}`;
    const rawValue = baseValue * multiplier;
    const value = stat === 'speed'
        ? Math.round(rawValue * 100) / 100
        : Math.round(rawValue);
    CHIPS.set(id, {
        id,
        name: `${displayName}·${qualityName}`,
        type,
        stat,
        baseValue,
        quality,
        value,
    });
}

addChipFamily('firepower', '火力芯片', 'ATTACK', 'firepower', 10);
addChipFamily('armor', '装甲芯片', 'DEFENSE', 'armor', 2);
addChipFamily('hp', '耐久芯片', 'DEFENSE', 'hp', 30);
addChipFamily('energy', '能源芯片', 'UTILITY', 'energyCapacity', 8);
addChipFamily('regen', '回能芯片', 'UTILITY', 'energyRegen', 2);
addChipFamily('speed', '机动芯片', 'UTILITY', 'speed', 0.3);

export function getUpgradeCost(targetLevel: number): PartUpgradeCost | null {
    if (
        !Number.isInteger(targetLevel)
        || targetLevel < 2
        || targetLevel > MAX_SLOT_LEVEL
    ) {
        return null;
    }
    const fixed = UPGRADE_COSTS.find(
        (cost) => cost.targetLevel === targetLevel,
    );
    if (fixed) {
        return fixed;
    }
    const overflowSteps = targetLevel - 5;
    return {
        targetLevel,
        metal: 260 + 80 * overflowSteps + 10 * overflowSteps * overflowSteps,
        crystal: 3 + Math.floor(overflowSteps / 5),
        calibrationChips: 7 + Math.floor((overflowSteps + 1) / 2),
    };
}

export function getUpgradeCosts(): readonly PartUpgradeCost[] {
    return UPGRADE_COSTS;
}

export function getChipDefinition(chipId: string | null | undefined): ChipDefinition | null {
    return chipId ? CHIPS.get(chipId) ?? null : null;
}

export function getChipDefinitions(): readonly ChipDefinition[] {
    return [...CHIPS.values()];
}

export function getSocketUnlockLevel(socketIndex: number): number {
    if (socketIndex === 0) {
        return 3;
    }
    if (socketIndex === 1) {
        return 5;
    }
    return -1;
}

export function slotLevel(
    slotLevels: Readonly<Record<string, number>>,
    slot: GrowthSlot,
): number {
    return clampSlotLevel(slotLevels[slot] ?? 1);
}

export function slotFor(part: PartModel): GrowthSlot {
    if (part.category === 'CORE') {
        return 'core';
    }
    if (part.category === 'UPPER') {
        return 'upper';
    }
    if (part.category === 'LOWER') {
        return 'lower';
    }
    if (part.category === 'AUX') {
        return 'aux';
    }
    return part.weaponType === 'PRIMARY'
        ? 'primaryWeapon'
        : 'secondaryWeapon';
}

export function acceptsChip(part: PartModel, chip: ChipDefinition): boolean {
    const category = part.category;
    if (!acceptsChipType(category, chip.type)) {
        return false;
    }
    if (chip.id.startsWith('chip-speed-')) {
        return category === 'LOWER' || category === 'WEAPON';
    }
    return true;
}

export function effectivePartHp(part: PartModel, level: number): number {
    if (part.category === 'UPPER') {
        return Math.round(part.hp * growthMultiplier(level, 0.06, 0.02));
    }
    if (part.category === 'LOWER') {
        return Math.round(part.hp * growthMultiplier(level, 0.05, 0.02));
    }
    if (part.category === 'AUX') {
        return Math.round(part.hp * growthMultiplier(level, 0.04, 0.015));
    }
    return part.hp;
}

export function effectivePartArmor(part: PartModel, level: number): number {
    if (part.category === 'UPPER') {
        return Math.round(
            part.armor * growthMultiplier(level, 0.03, 0.01),
        );
    }
    return part.armor;
}

export function effectivePartFirepower(part: PartModel, level: number): number {
    if (part.category === 'WEAPON') {
        return Math.round(
            part.firepower * growthMultiplier(level, 0.07, 0.02),
        );
    }
    return part.firepower;
}

export function effectivePartEnergyCapacity(part: PartModel, level: number): number {
    if (part.category === 'CORE') {
        return Math.round(
            part.energyCapacity * growthMultiplier(level, 0.05, 0.015),
        );
    }
    return part.energyCapacity;
}

export function effectivePartEnergyRegen(part: PartModel, level: number): number {
    if (part.category === 'CORE') {
        return Math.round(
            part.energyRegen * growthMultiplier(level, 0.04, 0.01),
        );
    }
    return part.energyRegen;
}

export function effectivePartCarryCapacity(part: PartModel, level: number): number {
    if (part.category === 'LOWER') {
        return Math.round(
            part.carryCapacity * growthMultiplier(level, 0.04, 0.015),
        );
    }
    return part.carryCapacity;
}

function acceptsChipType(category: PartModel['category'], type: ChipType): boolean {
    if (category === 'CORE' || category === 'LOWER') {
        return type === 'UTILITY';
    }
    if (category === 'UPPER') {
        return type === 'DEFENSE';
    }
    if (category === 'WEAPON') {
        return type === 'ATTACK' || type === 'UTILITY';
    }
    if (category === 'AUX') {
        return type === 'DEFENSE' || type === 'UTILITY';
    }
    return false;
}

function growthMultiplier(
    level: number,
    earlyRate: number,
    overflowRate: number,
): number {
    const safeLevel = clampSlotLevel(level);
    const earlyGrowth = Math.min(safeLevel - 1, 4);
    const overflowGrowth = Math.max(0, safeLevel - 5);
    return 1 + earlyRate * earlyGrowth + overflowRate * overflowGrowth;
}

function clampSlotLevel(level: number): number {
    return Math.max(1, Math.min(MAX_SLOT_LEVEL, level));
}
