import { AssemblyStats, BlueprintSelection } from '../models/BlueprintModel';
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
    candidates: readonly HangarCandidateViewModel[];
    comparison: HangarComparison | null;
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
