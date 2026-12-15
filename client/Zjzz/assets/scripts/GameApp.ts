import {
    _decorator,
    Component,
    director,
    JsonAsset,
    ResolutionPolicy,
    resources,
    sys,
    view,
} from 'cc';
import { WarTestController } from './controllers/WarTestController';
import { BattleManager } from './managers/BattleManager';
import { BattleRuntime } from './managers/BattleRuntime';
import { MissionBattleManager } from './managers/MissionBattleManager';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { UnitCombatConfigManager } from './managers/UnitCombatConfigManager';
import { PlayerCommanderLoadout } from './managers/UnitManager';
import { BlueprintStore } from './managers/BlueprintStore';
import { CatalogManager } from './managers/CatalogManager';
import { AssemblyManager } from './managers/AssemblyManager';
import { PartCatalogJson } from './models/PartModel';
import {
    LoadedStage,
    StageAssetManager,
} from './managers/StageAssetManager';
import { NetworkManager } from './managers/NetworkManager';
import { BattleSessionStore } from './managers/BattleSessionStore';
import { BattleSyncManager } from './managers/BattleSyncManager';
import { StageSelectionStore } from './managers/StageSelectionStore';
import {
    blueprintFromServer,
    ServerPlayerState,
} from './models/ServerModel';

const { ccclass } = _decorator;

/**
 * WarTest 场景和 MVC 应用之间的生命周期桥。
 */
@ccclass('GameApp')
export class GameApp extends Component {
    private controller: WarTestController | null = null;
    private battleSync: BattleSyncManager | null = null;

    onLoad(): void {
        view.setDesignResolutionSize(1334, 750, ResolutionPolicy.FIXED_HEIGHT);
        void this.initialize().catch((error: unknown) => {
            console.error('[WarTest] 初始化失败', error);
        });
    }

    update(deltaTime: number): void {
        this.controller?.update(deltaTime);
    }

    onDestroy(): void {
        this.controller = null;
    }

    private async initialize(): Promise<void> {
        const [, , loadedStage] = await Promise.all([
            AnimationCatalogManager.loadAll(),
            UnitCombatConfigManager.load(),
            this.loadStage(),
        ]);
        if (!new BlueprintStore(sys.localStorage).load()) {
            director.loadScene('Hangar');
            return;
        }
        const battle = await this.createBattle(loadedStage);
        this.controller = new WarTestController(
            this.node,
            battle,
            (result, waveReached, bossDefeated) => {
                if (!this.battleSync) {
                    return '服务端未连接，战斗结果仅保存在本地';
                }
                return this.battleSync.settle(
                    result,
                    waveReached,
                    bossDefeated,
                ).then((settlement) => settlement
                    ? `战斗已结算：金属 +${settlement.rewards.metal} / 晶体 +${settlement.rewards.crystal}`
                    : null);
            },
            loadedStage?.tiledMapAsset,
        );
        await this.controller.initialize();
    }

    private async createBattle(loadedStage: LoadedStage | null): Promise<BattleRuntime> {
        try {
            const catalogJson = await this.loadCatalog();
            const catalog = new CatalogManager();
            catalog.load(catalogJson);
            const store = new BlueprintStore(sys.localStorage);
            let blueprint = store.load();
            if (!blueprint) {
                return this.createRuntime(loadedStage);
            }
            let remoteState: ServerPlayerState | null = null;
            const network = new NetworkManager(sys.localStorage);
            try {
                remoteState = await network.loadPlayerState();
                if (remoteState.configVersion !== catalog.version) {
                    throw new Error(
                        `客户端配置 ${catalog.version} 与服务端 ${remoteState.configVersion} 不一致`,
                    );
                }
                if (remoteState.blueprint) {
                    blueprint = blueprintFromServer(remoteState.blueprint);
                    store.save(blueprint);
                }
            } catch (error: unknown) {
                console.warn('[WarTest] 服务端状态不可用，继续使用本地战斗', error);
                remoteState = null;
            }
            const validation = new AssemblyManager(catalog).validate(blueprint);
            if (!validation.valid) {
                console.warn('[WarTest] 本地蓝图无效，使用默认配置', validation.errors);
                return this.createRuntime(loadedStage);
            }
            if (
                remoteState
                && blueprint.id !== null
                && remoteState.blueprint
            ) {
                const selection = new StageSelectionStore(sys.localStorage).load();
                try {
                    const sync = new BattleSyncManager(
                        network,
                        new BattleSessionStore(sys.localStorage),
                    );
                    await sync.beginOrResume({
                        stageId: selection.battleStageId,
                        blueprintId: blueprint.id,
                        configVersion: remoteState.configVersion,
                    });
                    this.battleSync = sync;
                } catch (error: unknown) {
                    console.warn('[WarTest] 服务端开战失败，继续本地战斗', error);
                    this.battleSync = null;
                }
            }
            const level = remoteState?.progress?.level ?? 1;
            const hull = remoteState?.progress?.hullCondition ?? 100;
            const levelBonus = 1 + Math.max(0, level - 1) * 0.08;
            const hullRatio = Math.max(0.05, Math.min(1, hull / 100));
            return this.createRuntime(loadedStage, {
                selection: blueprint.selection,
                stats: {
                    ...validation.stats,
                    hp: Math.round(validation.stats.hp * hullRatio * levelBonus),
                    armor: Math.round(validation.stats.armor * levelBonus),
                    firepower: Math.round(
                        validation.stats.firepower * levelBonus,
                    ),
                    speed: validation.stats.speed * (0.94 + hullRatio * 0.06),
                },
            });
        } catch (error) {
            console.warn('[WarTest] 无法读取拼装蓝图，使用默认配置', error);
            return this.createRuntime(loadedStage);
        }
    }

    private createRuntime(
        loadedStage: LoadedStage | null,
        loadout?: PlayerCommanderLoadout,
    ): BattleRuntime {
        if (loadedStage?.kind === 'mission') {
            return new MissionBattleManager(loadedStage.mission, loadout);
        }
        return new BattleManager(
            'CAMPAIGN',
            loadout,
            loadedStage?.kind === 'legacy' ? loadedStage.stage : null,
        );
    }

    private async loadStage(): Promise<LoadedStage | null> {
        try {
            return await StageAssetManager.loadActive();
        } catch (error) {
            console.warn('[WarTest] P0 地图配置加载失败，使用旧出生点回退', error);
            return null;
        }
    }

    private loadCatalog(): Promise<PartCatalogJson> {
        return new Promise<PartCatalogJson>((resolve, reject) => {
            resources.load('config/parts.p0', JsonAsset, (error, asset) => {
                if (error || !asset) {
                    reject(error ?? new Error('部件目录加载失败'));
                    return;
                }
                resolve(asset.json as unknown as PartCatalogJson);
            });
        });
    }
}
