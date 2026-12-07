import { KeyValueStorage } from './BlueprintStore';

export type StageMode = 'CAMPAIGN' | 'EXPEDITION' | 'ARENA';

export interface StageSelection {
    configPath: string;
    battleStageId: string;
    displayName: string;
    mode: StageMode;
}

const KEY = 'zjzz.stage.selection.v1';

export const DEFAULT_STAGE_SELECTION: StageSelection = {
    configPath: 'config/stages/p0-01-highway-checkpoint',
    battleStageId: 'p0-01-highway-checkpoint',
    displayName: '公路检查站',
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
                && typeof value.battleStageId === 'string'
                && typeof value.displayName === 'string'
                && (
                    value.mode === 'CAMPAIGN'
                    || value.mode === 'EXPEDITION'
                    || value.mode === 'ARENA'
                )
            ) {
                return value as StageSelection;
            }
        } catch {
            // Corrupt local selection falls back to the campaign stage.
        }
        return { ...DEFAULT_STAGE_SELECTION };
    }
}
