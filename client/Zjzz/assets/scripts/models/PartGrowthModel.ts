import { PartQuality } from './PartModel';

export type ChipType = 'ATTACK' | 'DEFENSE' | 'UTILITY';
export type ChipStat =
    | 'firepower'
    | 'armor'
    | 'hp'
    | 'energyCapacity'
    | 'energyRegen'
    | 'speed';
export type ChipQuality = PartQuality;
export type GrowthSlot =
    | 'core'
    | 'upper'
    | 'lower'
    | 'primaryWeapon'
    | 'secondaryWeapon'
    | 'aux';

export const GROWTH_SLOTS: readonly GrowthSlot[] = [
    'core',
    'upper',
    'lower',
    'primaryWeapon',
    'secondaryWeapon',
    'aux',
];

export interface ChipDefinition {
    id: string;
    name: string;
    type: ChipType;
    stat: ChipStat;
    baseValue: number;
    quality: ChipQuality;
    value: number;
    icon: string;
}

export interface PartUpgradeCost {
    targetLevel: number;
    metal: number;
    crystal: number;
    calibrationChips: number;
}

export interface PartGrowthSnapshot {
    slotLevels: Record<string, number>;
    partSockets: Record<string, Record<string, string>>;
}

export function emptyPartGrowth(): PartGrowthSnapshot {
    return {
        slotLevels: {},
        partSockets: {},
    };
}

export function normalizePartGrowth(
    value?: Partial<PartGrowthSnapshot> | null,
): PartGrowthSnapshot {
    const partSockets: Record<string, Record<string, string>> = {};
    for (const partId of Object.keys(value?.partSockets ?? {})) {
        partSockets[partId] = {
            ...(value?.partSockets?.[partId] ?? {}),
        };
    }
    return {
        slotLevels: { ...(value?.slotLevels ?? {}) },
        partSockets,
    };
}
