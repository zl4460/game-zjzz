import {
    JsonAsset,
    resources,
    sys,
    TiledMapAsset,
} from 'cc';
import { MissionStageDefinition } from '../models/MissionStageModel';
import { MissionStageManager } from './MissionStageManager';
import {
    DEFAULT_STAGE_SELECTION,
    StageSelectionStore,
} from './StageSelectionStore';
import { createRuntimeMapFromTiledMap } from './TiledMapSpatialAdapter';

export interface LoadedMission {
    mission: MissionStageDefinition;
    tiledMapAsset: TiledMapAsset;
}

/**
 * The only production stage loader. All playable stages use the mission-v1
 * contract and are rendered from the same TMX used for spatial data.
 */
export class StageAssetManager {
    static async loadActive(): Promise<LoadedMission> {
        const selection = new StageSelectionStore(sys.localStorage).load();
        try {
            return await loadMission(selection.configPath);
        } catch (error: unknown) {
            if (selection.configPath === DEFAULT_STAGE_SELECTION.configPath) {
                throw error;
            }
            console.warn(
                `[Stage] 所选关卡加载失败，回退默认关卡：${selection.configPath}`,
                error,
            );
            return loadMission(DEFAULT_STAGE_SELECTION.configPath);
        }
    }
}

async function loadMission(configPath: string): Promise<LoadedMission> {
    const stageJson = await loadJson(configPath);
    const mapFile = stageJson.mapFile;
    if (typeof mapFile !== 'string' || mapFile.length === 0) {
        throw new Error('任务配置缺少 mapFile');
    }
    if (
        !Array.isArray(stageJson.objectives)
        || !Array.isArray(stageJson.enemyGroups)
    ) {
        throw new Error(
            `正式关卡必须使用 mission-v1 配置：${configPath}`,
        );
    }
    const tiledMapAsset = await loadTiledMapAsset(
        removeTmxExtension(mapFile),
    );
    const mapJson = createRuntimeMapFromTiledMap(
        tiledMapAsset,
        stageJson,
    );
    return {
        mission: MissionStageManager.create(stageJson, mapJson),
        tiledMapAsset,
    };
}

function loadTiledMapAsset(path: string): Promise<TiledMapAsset> {
    return new Promise<TiledMapAsset>((resolve, reject) => {
        resources.load(path, TiledMapAsset, (error, asset) => {
            if (error || !asset) {
                reject(error ?? new Error(`TiledMap 资源加载失败：${path}`));
                return;
            }
            resolve(asset);
        });
    });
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

function removeTmxExtension(path: string): string {
    return path.endsWith('.tmx') ? path.slice(0, -4) : path;
}
