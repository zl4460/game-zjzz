import {
    EquipmentSlot,
    LoadoutChipFamily,
} from '../models/LoadoutModel';

export type LoadoutHangarTab = 'equipment' | 'upgrade' | 'chips';

export interface LoadoutHangarComparison {
    readonly previousName: string;
    readonly positive: readonly string[];
    readonly negative: readonly string[];
}

export interface LoadoutSlotSummaryViewModel {
    readonly slot: EquipmentSlot;
    readonly label: string;
    readonly itemName: string;
    readonly qualityLine: string;
    readonly level: number;
    readonly socketText: string;
}

export interface LoadoutCandidateViewModel {
    readonly id: string;
    readonly name: string;
    readonly qualityLabel: string;
    readonly tier: string;
    readonly summary: string;
    readonly iconPath: string;
    readonly selected: boolean;
    readonly previewed: boolean;
    readonly valid: boolean;
    readonly locked: boolean;
    readonly stateLabel: string;
}

export interface LoadoutPartPreviewViewModel {
    readonly id: string;
    readonly name: string;
    readonly meta: string;
    readonly summary: string;
    readonly actionLabel: '替换当前装备' | '安装装备';
    readonly canConfirm: boolean;
    readonly reason: string;
    readonly comparison: LoadoutHangarComparison | null;
}

export interface LoadoutMilestoneViewModel {
    readonly level: 3 | 5;
    readonly name: string;
    readonly description: string;
    readonly unlocked: boolean;
}

export interface LoadoutUpgradeViewModel {
    readonly label: string;
    readonly level: number;
    readonly milestones: readonly LoadoutMilestoneViewModel[];
    readonly nextLevel: number | null;
    readonly cost: {
        readonly metal: number;
        readonly crystal: number;
        readonly calibrationChips: number;
    } | null;
    readonly affordable: boolean;
    readonly reason: string;
    readonly positive: readonly string[];
    readonly negative: readonly string[];
}

export interface LoadoutSocketViewModel {
    readonly index: number;
    readonly label: string;
    readonly unlockLevel: number;
    readonly unlocked: boolean;
    readonly chipId: string | null;
    readonly chipName: string;
    readonly chipFamily: LoadoutChipFamily | null;
}

export interface LoadoutChipOptionViewModel {
    readonly id: string;
    readonly name: string;
    readonly family: LoadoutChipFamily;
    readonly qualityLabel: string;
    readonly valueText: string;
    readonly count: number;
    readonly selected: boolean;
}

export interface LoadoutChipDetailViewModel {
    readonly id: string;
    readonly name: string;
    readonly family: LoadoutChipFamily;
    readonly qualityLabel: string;
    readonly valueText: string;
    readonly inventoryCount: number;
    readonly currentChipName: string;
    readonly actionLabel: '嵌入' | '替换';
    readonly canConfirm: boolean;
    readonly canRemove: boolean;
    readonly reason: string;
}

export interface LoadoutHangarViewModel {
    readonly title: string;
    readonly activeSlot: EquipmentSlot;
    readonly activeSlotLabel: string;
    readonly activeTab: LoadoutHangarTab;
    readonly selectedItemName: string;
    readonly selectedItemMeta: string;
    readonly statsLines: readonly string[];
    readonly resourcesLine: string;
    readonly slotSummaries: readonly LoadoutSlotSummaryViewModel[];
    readonly candidates: readonly LoadoutCandidateViewModel[];
    readonly candidateIndex: number;
    readonly partPreview: LoadoutPartPreviewViewModel | null;
    readonly upgrade: LoadoutUpgradeViewModel;
    readonly sockets: readonly LoadoutSocketViewModel[];
    readonly selectedSocketIndex: number;
    readonly chipOptions: readonly LoadoutChipOptionViewModel[];
    readonly selectedChipId: string | null;
    readonly chipDetail: LoadoutChipDetailViewModel | null;
    readonly chipPage: number;
    readonly chipPageCount: number;
    readonly validationErrors: readonly string[];
}

export interface LoadoutHangarView {
    render(model: LoadoutHangarViewModel): void;
    showStatus(message: string): void;
    showPending?(pending: boolean, message?: string): void;
}
