import {
    JsonAsset,
    resources,
    sys,
} from 'cc';
import { StageDefinition } from '../models/StageModel';
import { StageManager } from './StageManager';
import { StageSelectionStore } from './StageSelectionStore';

export const P0_STAGE_PATH = 'config/stages/p0-01-highway-checkpoint';

/**
 * Loads stage metadata first, then its compiled TMX runtime map.
 */
export class StageAssetManager {
    static async loadP0(): Promise<StageDefinition> {
        return loadStage(P0_STAGE_PATH);
    }

    static async loadActive(): Promise<StageDefinition> {
        const selection = new StageSelectionStore(sys.localStorage).load();
        return loadStage(selection.configPath);
    }
}

async function loadStage(stagePath: string): Promise<StageDefinition> {
        const stageJson = await loadJson(stagePath);
        const runtimeMapFile = stageJson.runtimeMapFile;
        if (typeof runtimeMapFile !== 'string' || runtimeMapFile.length === 0) {
            throw new Error('Stage 配置缺少 runtimeMapFile');
        }
        const mapJson = await loadJson(removeJsonExtension(runtimeMapFile));
        return StageManager.create(stageJson, mapJson);
}

function loadJson(path: string): Promise<Record<string, unknown>> {
    return new Promise<Record<string, unknown>>((resolve, reject) => {
        resources.load(path, JsonAsset, (error, asset) => {
            if (error || !asset) {
                reject(error ?? new Error(`JSON 加载失败：${path}`));
                return;
            }
            if (typeof asset.json !== 'object' || asset.json === null) {
                reject(new Error(`JSON 根节点无效：${path}`));
                return;
            }
            resolve(asset.json as Record<string, unknown>);
        });
    });
}

function removeJsonExtension(path: string): string {
    return path.endsWith('.json') ? path.slice(0, -5) : path;
}
