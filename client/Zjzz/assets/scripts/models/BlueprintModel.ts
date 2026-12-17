export interface BlueprintSelection {
    core: string | null;
    upper: string | null;
    lower: string | null;
    primaryWeapon: string | null;
    secondaryWeapon?: string | null;
    aux?: string | null;
}

export interface AssemblyStats {
    hp: number;
    armor: number;
    mass: number;
    speed: number;
    firepower: number;
    energyCapacity: number;
    energyRegen: number;
    energyDemand: number;
}

export interface AssemblyValidation {
    valid: boolean;
    errors: string[];
    stats: AssemblyStats;
    partIds: string[];
}

export const EMPTY_ASSEMBLY_STATS: AssemblyStats = {
    hp: 0,
    armor: 0,
    mass: 0,
    speed: 0,
    firepower: 0,
    energyCapacity: 0,
    energyRegen: 0,
    energyDemand: 0,
};

/**
 * 玩家保存的一台机甲蓝图实体。
 * 只保存槽位组合和版本信息，属性由 AssemblyManager 统一重算。
 */
export class MechBlueprintModel {
    id: number | null;
    name: string;
    selection: BlueprintSelection;
    version: number;
    authoritativeStats: AssemblyStats | null;

    constructor(
        name: string,
        selection: BlueprintSelection,
        id: number | null = null,
        version = 0,
        authoritativeStats: AssemblyStats | null = null,
    ) {
        this.id = id;
        this.name = name;
        this.selection = { ...selection };
        this.version = version;
        this.authoritativeStats = authoritativeStats
            ? { ...authoritativeStats }
            : null;
    }

    get selectedPartIds(): string[] {
        return [
            this.selection.core,
            this.selection.upper,
            this.selection.lower,
            this.selection.primaryWeapon,
            this.selection.secondaryWeapon,
            this.selection.aux,
        ].filter((id): id is string => Boolean(id));
    }

    clone(): MechBlueprintModel {
        return new MechBlueprintModel(
            this.name,
            { ...this.selection },
            this.id,
            this.version,
            this.authoritativeStats,
        );
    }

    cloneWithSelection(selection: BlueprintSelection): MechBlueprintModel {
        return new MechBlueprintModel(
            this.name,
            { ...selection },
            this.id,
            this.version,
            this.authoritativeStats,
        );
    }
}
