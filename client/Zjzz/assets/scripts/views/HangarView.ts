import { AssemblyStats, BlueprintSelection } from '../models/BlueprintModel';
import {
    ChipDefinition,
    GrowthSlot,
    PartUpgradeCost,
} from '../models/PartGrowthModel';
import { PartModel } from '../models/PartModel';

export interface HangarCandidateViewModel {
    id: string;
    name: string;
    qualityLabel: string;
    tier: string;
    owned: boolean;
    selected: boolean;
    previewed: boolean;
    valid: boolean;
    interfaceLevel: number;
    statsSummary: string;
    stateLabel: string;
}

export interface HangarPartPreviewViewModel {
    id: string;
    name: string;
    qualityLabel: string;
    tier: string;
    sizeClass: string;
    mountClass: string;
    statsSummary: string;
    actionLabel: '替换当前部件' | '安装部件';
    canConfirm: boolean;
    reason: string;
    comparison: HangarComparison | null;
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

export interface HangarChipDetailViewModel {
    chip: ChipDefinition;
    icon: string;
    qualityLabel: string;
    inventoryCount: number;
    currentChip: ChipDefinition | null;
    actionLabel: '嵌入' | '替换';
    canConfirm: boolean;
    reason: string;
    comparison: HangarComparison | null;
}

export interface HangarSlotSummaryViewModel {
    slot: HangarSlot;
    label: string;
    partName: string;
    level: number;
    socketText: string;
}

export interface HangarMilestoneViewModel {
    level: 3 | 5;
    name: string;
    description: string;
    unlocked: boolean;
}

export interface HangarViewModel {
    blueprintName: string;
    activeSlot: HangarSlot;
    slotLabel: string;
    selectedPartName: string;
    selectedPartMeta: string;
    candidateIndex: number;
    candidateCount: number;
    selection: BlueprintSelection;
    stats: AssemblyStats;
    availableParts: readonly PartModel[];
    slotSummaries: readonly HangarSlotSummaryViewModel[];
    candidates: readonly HangarCandidateViewModel[];
    comparison: HangarComparison | null;
    partPreview: HangarPartPreviewViewModel | null;
    slotLevel: number;
    milestones: readonly HangarMilestoneViewModel[];
    sockets: readonly HangarSocketViewModel[];
    chipSocketIndex: number;
    selectedChipId: string | null;
    chipDetail: HangarChipDetailViewModel | null;
    canRemoveChip: boolean;
    chipOptions: readonly HangarChipOptionViewModel[];
    upgradeCost: PartUpgradeCost | null;
    upgradeAffordable: boolean;
    upgradeReason: string;
    upgradeComparison: HangarComparison | null;
}

export type HangarSlot = GrowthSlot;

/**
 * 机库视图端口。
 * Cocos 场景只要实现这个接口即可，Controller 不直接操作节点。
 */
export interface HangarView {
    render(model: HangarViewModel): void;
    showValidation(errors: readonly string[]): void;
    showSaveStatus(message: string): void;
}
