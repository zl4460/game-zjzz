export type ChipType = 'ATTACK' | 'DEFENSE' | 'UTILITY';
export type ChipStat =
    | 'firepower'
    | 'armor'
    | 'hp'
    | 'energyCapacity'
    | 'energyRegen'
    | 'speed';
export type ChipQuality = 'COMMON' | 'FINE' | 'RARE';

export interface ChipDefinition {
    id: string;
    name: string;
    type: ChipType;
    stat: ChipStat;
    baseValue: number;
    quality: ChipQuality;
    value: number;
}

export interface PartUpgradeCost {
    targetLevel: number;
    metal: number;
    crystal: number;
    calibrationChips: number;
}

export interface PartGrowthSnapshot {
    partLevels: Record<string, number>;
    partSockets: Record<string, Record<string, string>>;
}

export function emptyPartGrowth(): PartGrowthSnapshot {
    return {
        partLevels: {},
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
        partLevels: { ...(value?.partLevels ?? {}) },
        partSockets,
    };
}
