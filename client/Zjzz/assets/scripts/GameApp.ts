import {
    _decorator,
    Component,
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
import {
    LoadoutCombatLoadout,
    PlayerCommanderLoadout,
} from './managers/UnitManager';
import {
    LoadedMission,
    StageAssetManager,
} from './managers/StageAssetManager';
import { NetworkManager } from './managers/NetworkManager';
import { BattleSessionStore } from './managers/BattleSessionStore';
import {
    battleResultDigest,
    BattleSyncManager,
} from './managers/BattleSyncManager';
import { CampaignBattleSessionStore } from './managers/CampaignBattleSessionStore';
import {
    CampaignBattleSettlementEvidence,
    CampaignBattleSyncManager,
} from './managers/CampaignBattleSyncManager';
import {
    BattleTelemetryStore,
    createBattleTelemetryReport,
} from './managers/BattleTelemetryStore';
import { StageSelectionStore } from './managers/StageSelectionStore';
import { LoadoutCatalogManager } from './managers/LoadoutCatalogManager';
import {
    resolveLoadoutStats,
    validateLoadoutCompatibility,
} from './managers/LoadoutRules';
import { LoadoutStore } from './managers/LoadoutStore';
import {
    loadoutGrowthOf,
    loadoutProfileSignature,
    LoadoutProfileData,
} from './models/LoadoutProfileModel';
import { loadoutProfileFromServer } from './models/LoadoutServerModel';
import { BattleResultModel } from './models/BattleResultModel';
import { campaignRatingLabel } from './models/CampaignModel';

const { ccclass } = _decorator;

interface BattleLoadoutState {
    readonly catalog: LoadoutCatalogManager;
    readonly profile: LoadoutProfileData;
    readonly authoritative: boolean;
    readonly network: NetworkManager;
}

/**
 * WarTest 场景和 MVC 应用之间的生命周期桥。
 */
@ccclass('GameApp')
export class GameApp extends Component {
    private controller: WarTestController | null = null;
    private battleSync: BattleSyncManager | null = null;
    private campaignSync: CampaignBattleSyncManager | null = null;
    private activeBattle: BattleRuntime | null = null;
    private activeProfile: LoadoutProfileData | null = null;
    private activeStageId: string | null = null;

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
        this.activeBattle = null;
    }

    private async initialize(): Promise<void> {
        const [, , loadedMission] = await Promise.all([
            AnimationCatalogManager.loadAll(),
            UnitCombatConfigManager.load(),
            this.loadStage(),
        ]);
        const battle = await this.createBattle(loadedMission);
        this.controller = new WarTestController(
            this.node,
            battle,
            (result, waveReached, bossDefeated) => {
                this.recordBattleTelemetry(
                    result,
                    waveReached,
                    bossDefeated,
                );
                if (this.campaignSync) {
                    const evidence = this.createCampaignEvidence(
                        result,
                        waveReached,
                        bossDefeated,
                    );
                    return this.campaignSync.settle(evidence)
                        .then((settlement) => {
                            if (!settlement) {
                                return null;
                            }
                            const repeat = settlement.repeatReward;
                            const rating = settlement.rating
                                ? campaignRatingLabel(settlement.rating)
                                : '未评';
                            const newlyAvailable = settlement
                                .newlyAvailableRatingRewards.length;
                            return `战斗已结算：${rating}`
                                + ` / 金属 +${repeat.metal}`
                                + ` / 晶体 +${repeat.crystal}`
                                + (newlyAvailable > 0
                                    ? ` / 新评价奖励 ×${newlyAvailable}`
                                    : '')
                                + (settlement.completedQuestIds.length > 0
                                    ? ` / 任务完成 ×${settlement.completedQuestIds.length}`
                                    : '');
                        });
                }
                if (!this.battleSync) {
                    return '服务端未连接，战斗结果仅保存在本地';
                }
                return this.battleSync.settle(
                    result,
                    waveReached,
                    bossDefeated,
                ).then((settlement) => {
                    if (!settlement) {
                        return null;
                    }
                    const chipRewards
                        = settlement.rewards.chipRewards ?? {};
                    const chipCount = Object.keys(chipRewards).reduce(
                        (sum, chipId) => sum + chipRewards[chipId],
                        0,
                    );
                    return `战斗已结算：金属 +${settlement.rewards.metal}`
                        + ` / 晶体 +${settlement.rewards.crystal}`
                        + ` / 校准芯片 +${settlement.rewards.calibrationChips}`
                        + (chipCount > 0 ? ` / 芯片 ×${chipCount}` : '');
                });
            },
            loadedMission.tiledMapAsset,
        );
        await this.controller.initialize();
    }

    private async createBattle(
        loadedMission: LoadedMission,
    ): Promise<BattleRuntime> {
        const state = await this.loadBattleLoadout();
        const armor = state.catalog.findArmor(state.profile.armorId);
        const weapon = state.catalog.findWeapon(state.profile.weaponId);
        if (!armor || !weapon) {
            throw new Error('两槽位蓝图缺少可用装甲或武器');
        }
        const effective = resolveLoadoutStats(
            armor,
            weapon,
            loadoutGrowthOf(state.profile),
        );
        const issues = validateLoadoutCompatibility(
            armor,
            weapon,
            effective.armor,
        );
        if (issues.length > 0) {
            throw new Error(
                issues
                    .map((issue) => `${issue.message}；${issue.suggestion}`)
                    .join('；'),
            );
        }
        const loadoutCombat: LoadoutCombatLoadout = {
            armor,
            weapon,
            effective,
        };
        const selection = new StageSelectionStore(sys.localStorage).load();
        this.activeProfile = state.profile;
        this.activeStageId = selection.battleStageId;
        if (state.authoritative && state.profile.blueprint) {
            try {
                if (
                    selection.campaignStageId
                    && selection.campaignMode
                    && selection.campaignVersion
                ) {
                    const sync = new CampaignBattleSyncManager(
                        state.network,
                        new CampaignBattleSessionStore(sys.localStorage),
                    );
                    await sync.beginOrResume({
                        stageId: selection.campaignStageId,
                        mode: selection.campaignMode,
                        blueprintId: state.profile.blueprint.id,
                        configVersion: state.profile.blueprint.configVersion,
                        campaignVersion: selection.campaignVersion,
                        loadoutSignature: loadoutProfileSignature(
                            state.profile,
                        ),
                    });
                    this.campaignSync = sync;
                    this.battleSync = null;
                } else {
                    const sync = new BattleSyncManager(
                        state.network,
                        new BattleSessionStore(sys.localStorage),
                    );
                    await sync.beginOrResume({
                        stageId: selection.battleStageId,
                        blueprintId: state.profile.blueprint.id,
                        configVersion: state.profile.blueprint.configVersion,
                        loadoutSignature: loadoutProfileSignature(
                            state.profile,
                        ),
                    });
                    this.battleSync = sync;
                    this.campaignSync = null;
                }
            } catch (error: unknown) {
                console.warn(
                    '[WarTest] 两槽位服务端开战失败，继续缓存战斗',
                    error,
                );
                this.battleSync = null;
                this.campaignSync = null;
            }
        }
        const runtime = this.createRuntime(loadedMission, { loadoutCombat });
        this.activeBattle = runtime;
        return runtime;
    }

    private recordBattleTelemetry(
        result: BattleResultModel,
        waveReached: number,
        bossDefeated: boolean,
    ): void {
        const commander = this.activeBattle?.battlefield.units.get(
            'P-COMMANDER',
        );
        const combat = commander?.loadoutCombat;
        if (
            !commander
            || !combat
            || !this.activeProfile
            || !this.activeStageId
        ) {
            return;
        }
        new BattleTelemetryStore(sys.localStorage).append(
            createBattleTelemetryReport({
                stageId: this.activeStageId,
                result,
                waveReached,
                bossDefeated,
                profile: this.activeProfile,
                hpRemaining: commander.hp,
                maxHp: commander.maxHp,
                shieldRemaining: commander.shield,
                kills: commander.kills,
                combat: combat.telemetrySnapshot(),
            }),
        );
    }

    private createCampaignEvidence(
        result: BattleResultModel,
        waveReached: number,
        bossDefeated: boolean,
    ): CampaignBattleSettlementEvidence {
        const commander = this.activeBattle?.battlefield.units.get(
            'P-COMMANDER',
        );
        const hpRatio = commander && commander.maxHp > 0
            ? commander.hp / commander.maxHp
            : 0;
        let optionalObjectivesCompleted = 0;
        let optionalObjectivesTotal = 0;
        let protectedTargetsLost = 0;
        if (this.activeBattle instanceof MissionBattleManager) {
            const optional = this.activeBattle.objectiveStates.filter(
                (objective) => !objective.required,
            );
            optionalObjectivesTotal = optional.length;
            optionalObjectivesCompleted = optional.filter(
                (objective) => objective.complete,
            ).length;
            protectedTargetsLost = this.activeBattle.defendTargetStates
                .filter((target) => !target.alive)
                .length;
        }
        return {
            result: result.winner === 'PLAYER' ? 'VICTORY' : 'DEFEAT',
            durationMs: Math.max(
                0,
                Math.round(result.durationSeconds * 1000),
            ),
            waveReached,
            bossDefeated,
            hpRatio,
            optionalObjectivesCompleted,
            optionalObjectivesTotal,
            protectedTargetsLost,
            clientDigest: battleResultDigest(result),
        };
    }

    private async loadBattleLoadout(): Promise<BattleLoadoutState> {
        const raw = await this.loadJson('config/loadout.p0');
        const catalog = new LoadoutCatalogManager();
        catalog.load(raw);
        const store = new LoadoutStore(sys.localStorage);
        let profile = store.load(catalog);
        const network = new NetworkManager(sys.localStorage);
        try {
            const remote = await network.loadLoadoutState();
            profile = loadoutProfileFromServer(remote, catalog);
            store.save(profile);
            return {
                catalog,
                profile,
                authoritative: true,
                network,
            };
        } catch (error: unknown) {
            console.warn(
                '[Loadout] 服务端状态不可用，继续使用本地缓存配置',
                error,
            );
            return {
                catalog,
                profile,
                authoritative: false,
                network,
            };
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

    private loadJson(path: string): Promise<unknown> {
        return new Promise<unknown>((resolve, reject) => {
            resources.load(path, JsonAsset, (error, asset) => {
                if (error || !asset) {
                    reject(error ?? new Error(`JSON 加载失败：${path}`));
                    return;
                }
                resolve(asset.json);
            });
        });
    }
}
