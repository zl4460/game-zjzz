import { KeyValueStorage } from './BlueprintStore';
import { ChapterStageManager } from './ChapterStageManager';
import type { CampaignStageMode } from '../models/CampaignModel';

export type StageMode = 'CAMPAIGN' | 'EXPEDITION' | 'ARENA';

export interface StageSelection {
    configPath: string;
    battleStageId: string;
    displayName: string;
    mode: StageMode;
    campaignStageId?: string;
    campaignMode?: CampaignStageMode;
    campaignVersion?: string;
}

const KEY = 'zjzz.stage.selection.v1';
const LEGACY_SELECTIONS: Record<string, StageSelection> = {
    'config/stages/p0-01-highway-checkpoint': {
        configPath: 'config/stages/mission-v1/chapter-1-01-highway-checkpoint',
        battleStageId: 'p0-01-highway-checkpoint',
        displayName: '1-1 公路检查站',
        mode: 'CAMPAIGN',
    },
    'config/stages/p1-01-wasteland-relay': {
        configPath: 'config/stages/mission-v1/chapter-1-02-wasteland-relay',
        battleStageId: 'p1-01-wasteland-relay',
        displayName: '1-2 废土中继站',
        mode: 'EXPEDITION',
    },
};

export const DEFAULT_STAGE_SELECTION: StageSelection = {
    configPath: 'config/stages/mission-v1/chapter-1-01-highway-checkpoint',
    battleStageId: 'p0-01-highway-checkpoint',
    displayName: '1-1 公路检查站',
    mode: 'CAMPAIGN',
};

export class StageSelectionStore {
    constructor(private readonly storage: KeyValueStorage) {}

    save(selection: StageSelection): void {
        this.storage.setItem(KEY, JSON.stringify(selection));
    }

    load(): StageSelection {
        const raw = this.storage.getItem(KEY);
        if (!raw) {
            return { ...DEFAULT_STAGE_SELECTION };
        }
        try {
            const value = JSON.parse(raw) as Partial<StageSelection>;
            if (
                typeof value.configPath === 'string'
                && LEGACY_SELECTIONS[value.configPath]
            ) {
                return { ...LEGACY_SELECTIONS[value.configPath] };
            }
            if (
                typeof value.configPath === 'string'
                && typeof value.battleStageId === 'string'
                && typeof value.displayName === 'string'
                && (
                    value.mode === 'CAMPAIGN'
                    || value.mode === 'EXPEDITION'
                    || value.mode === 'ARENA'
                )
            ) {
                const chapterStage = ChapterStageManager.findByConfigPath(
                    value.configPath,
                );
                if (chapterStage) {
                    const selection: StageSelection = {
                        configPath: chapterStage.configPath,
                        battleStageId: value.mode === 'ARENA'
                            ? value.battleStageId
                            : chapterStage.battleStageId,
                        displayName: value.displayName,
                        mode: value.mode,
                    };
                    if (
                        typeof value.campaignStageId === 'string'
                        && (
                            value.campaignMode === 'NORMAL'
                            || value.campaignMode === 'ELITE'
                        )
                        && typeof value.campaignVersion === 'string'
                    ) {
                        selection.campaignStageId = value.campaignStageId;
                        selection.campaignMode = value.campaignMode;
                        selection.campaignVersion = value.campaignVersion;
                    }
                    return selection;
                }
            }
        } catch {
            // Corrupt local selection falls back to the campaign stage.
        }
        return { ...DEFAULT_STAGE_SELECTION };
    }
}
