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
import { BattleRuntime } from './managers/BattleRuntime';
import { MissionBattleManager } from './managers/MissionBattleManager';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { UnitCombatConfigManager } from './managers/UnitCombatConfigManager';
import { PlayerCommanderLoadout } from './managers/UnitManager';
import { LoadoutCombatLoadout } from './managers/UnitManager';
import { BlueprintStore } from './managers/BlueprintStore';
import { CatalogManager } from './managers/CatalogManager';
import { AssemblyManager } from './managers/AssemblyManager';
import type { PartGrowthSnapshot } from './models/PartGrowthModel';
import { PartCatalogJson } from './models/PartModel';
import {
    LoadedMission,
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
import { LoadoutCatalogManager } from './managers/LoadoutCatalogManager';
import { resolveLoadoutStats } from './managers/LoadoutRules';
import { LoadoutStore } from './managers/LoadoutStore';
import { loadoutGrowthOf } from './models/LoadoutProfileModel';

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
        const [, , loadedMission] = await Promise.all([
            AnimationCatalogManager.loadAll(),
            UnitCombatConfigManager.load(),
            this.loadStage(),
        ]);
        if (!new BlueprintStore(sys.localStorage).load()) {
            director.loadScene('Hangar');
            return;
        }
        const battle = await this.createBattle(loadedMission);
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
            loadedMission.tiledMapAsset,
        );
        await this.controller.initialize();
    }

    private async createBattle(loadedMission: LoadedMission): Promise<BattleRuntime> {
        const loadoutCombat = await this.loadDefaultLoadoutCombat();
        try {
            const catalogJson = await this.loadCatalog();
            const catalog = new CatalogManager();
            catalog.load(catalogJson);
            const store = new BlueprintStore(sys.localStorage);
            let blueprint = store.load();
            if (!blueprint) {
                return this.createRuntime(
                    loadedMission,
                    loadoutCombat ? { loadoutCombat } : undefined,
                );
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
            const growth: PartGrowthSnapshot | undefined = remoteState
                ? {
                    slotLevels: { ...(remoteState.slotLevels ?? {}) },
                    partSockets: { ...(remoteState.partSockets ?? {}) },
                }
                : undefined;
            const validation = new AssemblyManager(catalog).validate(
                blueprint,
                undefined,
                growth,
            );
            if (!validation.valid) {
                console.warn('[WarTest] 本地蓝图无效，使用默认配置', validation.errors);
                return this.createRuntime(
                    loadedMission,
                    loadoutCombat ? { loadoutCombat } : undefined,
                );
            }
            const baseStats = blueprint.authoritativeStats ?? validation.stats;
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
            return this.createRuntime(loadedMission, {
                selection: blueprint.selection,
                slotLevels: { ...(remoteState?.slotLevels ?? {}) },
                stats: {
                    ...baseStats,
                    hp: Math.round(baseStats.hp * hullRatio * levelBonus),
                    armor: Math.round(baseStats.armor * levelBonus),
                    firepower: Math.round(
                        baseStats.firepower * levelBonus,
                    ),
                    speed: baseStats.speed * (0.94 + hullRatio * 0.06),
                },
                loadoutCombat: loadoutCombat ?? undefined,
            });
        } catch (error) {
            console.warn('[WarTest] 无法读取拼装蓝图，使用默认配置', error);
            return this.createRuntime(
                loadedMission,
                loadoutCombat ? { loadoutCombat } : undefined,
            );
        }
    }

    private createRuntime(
        loadedMission: LoadedMission,
        loadout?: PlayerCommanderLoadout,
    ): BattleRuntime {
        return new MissionBattleManager(loadedMission.mission, loadout);
    }

    private loadStage(): Promise<LoadedMission> {
        return StageAssetManager.loadActive();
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

    private async loadDefaultLoadoutCombat(): Promise<LoadoutCombatLoadout | null> {
        try {
            const raw = await new Promise<unknown>((resolve, reject) => {
                resources.load(
                    'config/loadout.p0',
                    JsonAsset,
                    (error, asset) => {
                        if (error || !asset) {
                            reject(error ?? new Error('两槽位装备目录加载失败'));
                            return;
                        }
                        resolve(asset.json);
                    },
                );
            });
            const catalog = new LoadoutCatalogManager();
            catalog.load(raw);
            const profile = new LoadoutStore(sys.localStorage).load(catalog);
            const armor = catalog.findArmor(profile.armorId)
                ?? catalog.allArmors[0];
            const weapon = catalog.findWeapon(profile.weaponId)
                ?? catalog.allWeapons[0];
            if (!armor || !weapon) {
                return null;
            }
            const effective = resolveLoadoutStats(
                armor,
                weapon,
                loadoutGrowthOf(profile),
            );
            return { armor, weapon, effective };
        } catch (error: unknown) {
            console.warn('[Loadout] 无法加载两槽位战斗配置，回退旧主机甲', error);
            return null;
        }
    }
}
