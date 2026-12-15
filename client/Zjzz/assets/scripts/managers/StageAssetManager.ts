import {
    JsonAsset,
    resources,
    sys,
    TiledMapAsset,
} from 'cc';
import { StageDefinition } from '../models/StageModel';
import { MissionStageDefinition } from '../models/MissionStageModel';
import { StageManager } from './StageManager';
import { MissionStageManager } from './MissionStageManager';
import { StageSelectionStore } from './StageSelectionStore';
import { createRuntimeMapFromTiledMap } from './TiledMapSpatialAdapter';

export const P0_STAGE_PATH = 'config/stages/p0-01-highway-checkpoint';

export type LoadedStage =
    | {
        kind: 'legacy';
        stage: StageDefinition;
        tiledMapAsset?: TiledMapAsset;
    }
    | {
        kind: 'mission';
        mission: MissionStageDefinition;
        tiledMapAsset: TiledMapAsset;
    };

/**
 * Loads stage metadata first, then its compiled TMX runtime map.
 */
export class StageAssetManager {
    static async loadP0(): Promise<StageDefinition> {
        const loaded = await loadStage(P0_STAGE_PATH);
        if (loaded.kind !== 'legacy') {
            throw new Error('P0 默认关卡必须是旧版 Stage 配置');
        }
        return loaded.stage;
    }

    static async loadActive(): Promise<LoadedStage> {
        const selection = new StageSelectionStore(sys.localStorage).load();
        return loadStage(selection.configPath);
    }
}

async function loadStage(stagePath: string): Promise<LoadedStage> {
        const stageJson = await loadJson(stagePath);
        const mapFile = stageJson.mapFile;
        if (typeof mapFile !== 'string' || mapFile.length === 0) {
            throw new Error('Stage 配置缺少 mapFile');
        }
        const tiledMapAsset = await loadTiledMapAsset(
            removeTmxExtension(mapFile),
        );
        const mapJson = createRuntimeMapFromTiledMap(
            tiledMapAsset,
            stageJson,
        );
        if (Array.isArray(stageJson.objectives)
            && Array.isArray(stageJson.enemyGroups)) {
            return {
                kind: 'mission',
                mission: MissionStageManager.create(stageJson, mapJson),
                tiledMapAsset,
            };
        }
        return {
            kind: 'legacy',
            stage: StageManager.create(stageJson, mapJson),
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

function removeJsonExtension(path: string): string {
    return path.endsWith('.json') ? path.slice(0, -5) : path;
}

function removeTmxExtension(path: string): string {
    return path.endsWith('.tmx') ? path.slice(0, -4) : path;
}
