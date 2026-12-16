import { AssemblyStats, BlueprintSelection } from '../models/BlueprintModel';
import { ChipDefinition, PartUpgradeCost } from '../models/PartGrowthModel';
import { PartModel } from '../models/PartModel';

export interface HangarCandidateViewModel {
    id: string;
    name: string;
    owned: boolean;
    selected: boolean;
    valid: boolean;
    interfaceLevel: number;
    statsSummary: string;
    stateLabel: string;
}

export interface HangarComparison {
    previousPartName: string;
    positive: readonly string[];
    negative: readonly string[];
}

export interface HangarSocketViewModel {
    index: number;
    unlockLevel: number;
    unlocked: boolean;
    chipId: string | null;
    chipName: string;
}

export interface HangarChipOptionViewModel {
    chip: ChipDefinition;
    count: number;
}

export interface HangarSlotSummaryViewModel {
    slot: HangarSlot;
    label: string;
    partName: string;
    level: number;
    socketText: string;
}

export interface HangarViewModel {
    blueprintName: string;
    activeSlot: HangarSlot;
    slotLabel: string;
    selectedPartName: string;
    candidateIndex: number;
    candidateCount: number;
    selection: BlueprintSelection;
    stats: AssemblyStats;
    availableParts: readonly PartModel[];
    slotSummaries: readonly HangarSlotSummaryViewModel[];
    candidates: readonly HangarCandidateViewModel[];
    comparison: HangarComparison | null;
    partLevel: number;
    maxPartLevel: number;
    sockets: readonly HangarSocketViewModel[];
    chipOptions: readonly HangarChipOptionViewModel[];
    upgradeCost: PartUpgradeCost | null;
    upgradeAffordable: boolean;
    upgradeReason: string;
    upgradeComparison: HangarComparison | null;
}

export type HangarSlot =
    | 'core'
    | 'upper'
    | 'lower'
    | 'primaryWeapon'
    | 'secondaryWeapon'
    | 'aux';

/**
 * 机库视图端口。
 * Cocos 场景只要实现这个接口即可，Controller 不直接操作节点。
 */
export interface HangarView {
    render(model: HangarViewModel): void;
    showValidation(errors: readonly string[]): void;
    showSaveStatus(message: string): void;
}
