import {
    _decorator,
    Component,
    director,
    instantiate,
    JsonAsset,
    ResolutionPolicy,
    Prefab,
    resources,
    sys,
    UITransform,
    view,
} from 'cc';
import { loadPrefab } from './core/PrefabLoader';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { ChapterStageManager } from './managers/ChapterStageManager';
import { ItemCatalogManager } from './managers/ItemCatalogManager';
import { NetworkManager, NetworkRequestError } from './managers/NetworkManager';
import {
    evaluateServiceStates,
    formatCountdown,
    MAX_COMMANDER_LEVEL,
    SUPPLY_COOLDOWN_SECONDS,
} from './managers/ProgressRules';
import {
    StageSelectionStore,
} from './managers/StageSelectionStore';
import type { StageSelection } from './managers/StageSelectionStore';
import type { ChapterStageState } from './models/ChapterStageModel';
import {
    DEFAULT_PROGRESS,
} from './models/P1Model';
import type { ArenaOpponent } from './models/P1Model';
import type { ServerProgress } from './models/P1Model';
import type { ServerPlayerState, ServerWallet } from './models/ServerModel';
import { MainUIPrefab } from './views/prefabs/MainUIPrefab';
import { UiFeedback, UiToastTone } from './views/UiFeedback';
import { WarehousePanel } from './views/WarehousePanel';

const { ccclass } = _decorator;

const ARENA_STAGE = {
    configPath: 'config/stages/mission-v1/chapter-1-02-wasteland-relay',
    displayName: '废土中继站',
} as const;
const WAREHOUSE_SEEN_KEY = 'zjzz.warehouse.seen.v1';

@ccclass('MainApp')
export class MainApp extends Component {
    private network: NetworkManager | null = null;
    private mainUi: MainUIPrefab | null = null;
    private state: ServerPlayerState | null = null;
    private wallet: ServerWallet = { metal: 0, crystal: 0, version: 0 };
    private progress: ServerProgress = { ...DEFAULT_PROGRESS };
    private selectedChapterStageId: string | null = null;
    private feedback: UiFeedback | null = null;
    private warehouse: WarehousePanel | null = null;
    private itemInventory: Record<string, number> = {};

    onLoad(): void {
        view.setDesignResolutionSize(1334, 750, ResolutionPolicy.FIXED_HEIGHT);
        const transform = this.node.getComponent(UITransform)
            ?? this.node.addComponent(UITransform);
        transform.setContentSize(1334, 750);
        void this.initialize().catch((error: unknown) => {
            console.error('[Main] 初始化失败', error);
        });
    }

    private async initialize(): Promise<void> {
        await AnimationCatalogManager.loadAll();
        const [
            prefab,
            warehousePrefab,
            feedbackPrefab,
            itemCatalogJson,
        ] = await Promise.all([
            loadPrefab('ui/MainUI/MainUI'),
            loadPrefab('ui/WarehouseUI/WarehousePanel'),
            loadPrefab('ui/Common/UiFeedback'),
            this.loadJson('config/items.p0'),
        ]);
        const node = instantiate(prefab as Prefab);
        node.parent = this.node;
        node.setPosition(0, 0, 0);
        const mainUi = node.getComponent(MainUIPrefab);
        if (!mainUi) {
            throw new Error('MainUI 预制体缺少 MainUIPrefab');
        }
        this.mainUi = mainUi;
        const warehouseNode = instantiate(warehousePrefab as Prefab);
        warehouseNode.parent = this.node;
        warehouseNode.setPosition(0, 0, 0);
        this.warehouse = warehouseNode.getComponent(WarehousePanel)
            ?? warehouseNode.addComponent(WarehousePanel);
        const itemCatalog = new ItemCatalogManager();
        itemCatalog.load(itemCatalogJson);
        this.warehouse.configure(itemCatalog);
        const feedbackNode = instantiate(feedbackPrefab as Prefab);
        feedbackNode.parent = this.node;
        feedbackNode.setPosition(0, 0, 0);
        this.feedback = feedbackNode.getComponent(UiFeedback)
            ?? feedbackNode.addComponent(UiFeedback);
        this.network = new NetworkManager(sys.localStorage);
        try {
            ChapterStageManager.configureRewards(
                await this.network.loadBattleRewardCatalog(),
            );
        } catch (error: unknown) {
            console.warn(
                '[Main] 未能读取服务端奖励目录，使用内置奖励快照',
                error,
            );
        }
        mainUi.bindActions({
            openHangar: () => director.loadScene('Hangar'),
            launchCampaign: () => this.launchSelectedChapterStage(),
            launchExpedition: () => this.launchChapterStage(
                'chapter-1-02-wasteland-relay',
                'EXPEDITION',
            ),
            selectChapterStage: (stage) => this.selectChapterStage(stage),
            openArena: () => {
                void this.openArena();
            },
            challenge: (opponent) => this.launchStage({
                ...ARENA_STAGE,
                battleStageId: opponent.stageId,
                displayName: `${opponent.nickname} 防守战`,
                mode: 'ARENA',
            }),
            repair: () => {
                void this.confirmProgressAction('repair');
            },
            claimSupply: () => {
                void this.confirmProgressAction('supply');
            },
            upgrade: () => {
                void this.confirmProgressAction('upgrade');
            },
            openWarehouse: () => this.openWarehouse(),
        });
        await this.refresh();
    }

    private async refresh(): Promise<void> {
        if (!this.network) {
            return;
        }
        this.feedback?.showLoading('正在同步', '读取基地数据');
        try {
            const state = await this.network.loadPlayerState();
            this.feedback?.hideLoading();
            this.applyServerState(state);
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            this.notify(
                `服务端离线：${formatError(error)}；已使用本地演示数据`,
                'warning',
            );
            this.renderHome('离线机师');
        }
    }

    private async openArena(): Promise<void> {
        if (!this.network) {
            return;
        }
        this.feedback?.showLoading('正在连接', '异步竞技场');
        try {
            const board = await this.network.loadArenaOpponents();
            this.feedback?.hideLoading();
            this.progress.arenaRating = board.arenaRating;
            this.renderHome();
            this.mainUi?.showArena(board);
            this.notify(
                `已匹配 ${board.opponents.length} 名防守机师，`
                + `当前竞技分 ${board.arenaRating}`,
                'success',
            );
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            this.notify(`竞技场不可用：${formatError(error)}`, 'error');
        }
    }

    private async confirmProgressAction(
        action: 'repair' | 'supply' | 'upgrade',
    ): Promise<void> {
        const state = evaluateServiceStates(this.progress, this.wallet)[action];
        if (!state.enabled) {
            this.notify(
                state.reason,
                state.tone === 'info' ? 'info' : 'warning',
            );
            return;
        }
        const copy = action === 'repair'
            ? {
                title: '维修主机甲',
                message: `当前完整度 ${this.progress.hullCondition}%，`
                    + `维修后将恢复至 100%，消耗 ${state.metalCost} 金属。`,
                confirmText: '确认维修',
            }
            : action === 'supply'
                ? {
                    title: '领取补给',
                    message: `可领取 ${state.metalReward} 金属和 `
                        + `${state.crystalReward} 晶体，`
                        + `领取后进入 ${formatCountdown(SUPPLY_COOLDOWN_SECONDS)} 冷却。`,
                    confirmText: '领取',
                }
                : {
                    title: '升级指挥核心',
                    message: `Lv.${this.progress.level} → `
                        + `Lv.${Math.min(MAX_COMMANDER_LEVEL, this.progress.level + 1)}，`
                        + `消耗 ${state.metalCost} 金属和 ${state.crystalCost} 晶体。`,
                    confirmText: '升级',
                };
        const confirmed = this.feedback
            ? await this.feedback.showConfirm({
                ...copy,
                cancelText: '取消',
            })
            : true;
        if (!confirmed) {
            return;
        }
        await this.runProgressAction(action);
    }

    private async runProgressAction(
        action: 'repair' | 'supply' | 'upgrade',
    ): Promise<void> {
        if (!this.network) {
            return;
        }
        const actionState = evaluateServiceStates(
            this.progress,
            this.wallet,
        )[action];
        this.feedback?.showLoading(
            '正在处理',
            action === 'repair'
                ? '正在维修主机甲'
                : action === 'supply'
                    ? '正在领取资源补给'
                    : '正在升级指挥核心',
        );
        try {
            const result = action === 'repair'
                ? await this.network.repairCommander()
                : action === 'supply'
                    ? await this.network.claimSupply()
                    : await this.network.upgradeCommander();
            this.feedback?.hideLoading();
            this.wallet = result.wallet;
            this.progress = result.progress;
            this.renderHome();
            if (action === 'supply' && this.feedback) {
                await this.feedback.showRewards({
                    title: '补给已入库',
                    rewards: [
                        {
                            name: '金属',
                            amount: `+${actionState.metalReward}`,
                            tone: 'metal',
                        },
                        {
                            name: '晶体',
                            amount: `+${actionState.crystalReward}`,
                            tone: 'crystal',
                        },
                    ],
                    confirmText: '收下',
                });
            } else {
                this.notify(result.message, 'success');
            }
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            const feedback = serviceErrorFeedback(error);
            if (
                error instanceof NetworkRequestError
                && error.status === 409
                && this.network
            ) {
                try {
                    this.applyServerState(
                        await this.network.loadPlayerState(),
                    );
                } catch {
                    // Keep the current local snapshot when refresh also fails.
                }
            }
            this.notify(feedback.message, feedback.tone);
        }
    }

    private selectChapterStage(stage: ChapterStageState): void {
        const state = ChapterStageManager.state(this.progress, stage.id);
        if (!state?.unlocked) {
            this.notify(
                state?.lockedBy
                    ? `关卡尚未解锁：请先通关 ${state.lockedBy}`
                    : '关卡尚未解锁',
                'warning',
            );
            return;
        }
        this.selectedChapterStageId = state.id;
        this.saveChapterSelection(state);
        this.renderHome();
        this.notify(
            `已选择 1-${state.stageNumber} ${state.displayName}：${state.objective}`,
            'success',
        );
    }

    private launchSelectedChapterStage(): void {
        const state = this.currentChapterState();
        if (!state?.unlocked) {
            this.notify('当前章节关卡尚未解锁', 'warning');
            return;
        }
        this.launchStage({
            configPath: state.configPath,
            battleStageId: state.battleStageId,
            displayName: `1-${state.stageNumber} ${state.displayName}`,
            mode: 'CAMPAIGN',
        });
    }

    private launchChapterStage(
        stageId: string,
        mode: 'CAMPAIGN' | 'EXPEDITION',
    ): void {
        const state = ChapterStageManager.state(this.progress, stageId);
        if (!state?.unlocked) {
            this.notify(
                state?.lockedBy
                    ? `关卡尚未解锁：请先通关 ${state.lockedBy}`
                    : '关卡尚未解锁',
                'warning',
            );
            return;
        }
        this.selectedChapterStageId = state.id;
        this.launchStage({
            configPath: state.configPath,
            battleStageId: state.battleStageId,
            displayName: `1-${state.stageNumber} ${state.displayName}`,
            mode,
        });
    }

    private saveChapterSelection(stage: ChapterStageState): void {
        new StageSelectionStore(sys.localStorage).save({
            configPath: stage.configPath,
            battleStageId: stage.battleStageId,
            displayName: `1-${stage.stageNumber} ${stage.displayName}`,
            mode: 'CAMPAIGN',
        });
    }

    private launchStage(selection: StageSelection): void {
        new StageSelectionStore(sys.localStorage).save(selection);
        void director.loadScene('WarTest');
    }

    private currentChapterState(): ChapterStageState | null {
        const states = ChapterStageManager.states(
            this.progress,
            this.selectedChapterStageId ?? undefined,
        );
        const selected = states.find((state) => state.selected) ?? null;
        this.selectedChapterStageId = selected?.id ?? null;
        return selected;
    }

    private renderHome(nickname = this.state?.nickname ?? '开发机师'): void {
        const states = ChapterStageManager.states(
            this.progress,
            this.selectedChapterStageId ?? undefined,
        );
        const selected = states.find((state) => state.selected) ?? null;
        this.selectedChapterStageId = selected?.id ?? null;
        this.mainUi?.render(
            nickname,
            this.wallet,
            this.progress,
            states,
            this.itemInventory,
        );
    }

    private applyServerState(state: ServerPlayerState): void {
        this.state = state;
        this.wallet = { ...state.wallet };
        this.progress = state.progress
            ? {
                ...state.progress,
                stages: { ...(state.progress.stages ?? {}) },
            }
            : { ...DEFAULT_PROGRESS };
        this.itemInventory = { ...(state.itemInventory ?? {}) };
        this.renderHome(state.nickname);
        this.updateWarehouseAlert();
    }

    private openWarehouse(): void {
        if (!this.warehouse) {
            this.notify('仓库面板尚未加载', 'error');
            return;
        }
        this.warehouse.open(this.wallet, this.itemInventory);
        sys.localStorage.setItem(
            WAREHOUSE_SEEN_KEY,
            JSON.stringify(this.itemInventory),
        );
        this.mainUi?.setWarehouseAlert(false);
    }

    private updateWarehouseAlert(): void {
        let seen: Record<string, number> = {};
        const raw = sys.localStorage.getItem(WAREHOUSE_SEEN_KEY);
        if (raw) {
            try {
                const parsed = JSON.parse(raw) as Record<string, number>;
                if (parsed && typeof parsed === 'object') {
                    seen = parsed;
                }
            } catch {
                seen = {};
            }
        }
        let hasNew = false;
        for (const itemId of Object.keys(this.itemInventory)) {
            if ((this.itemInventory[itemId] ?? 0) > (seen[itemId] ?? 0)) {
                hasNew = true;
                break;
            }
        }
        this.mainUi?.setWarehouseAlert(hasNew);
    }

    private notify(message: string, tone: UiToastTone = 'info'): void {
        if (this.feedback) {
            this.feedback.toast(message, tone);
            return;
        }
        this.mainUi?.showStatus(message);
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

function formatError(error: unknown): string {
    if (error instanceof NetworkRequestError) {
        return error.message;
    }
    return error instanceof Error ? error.message : '未知错误';
}

function serviceErrorFeedback(
    error: unknown,
): { message: string; tone: UiToastTone } {
    if (error instanceof NetworkRequestError) {
        switch (error.code) {
            case 'RESOURCE_INSUFFICIENT':
                return { message: error.message, tone: 'warning' };
            case 'SUPPLY_NOT_READY':
                return {
                    message: '补给仍在生产中，请等待冷却结束后再领取',
                    tone: 'warning',
                };
            case 'COMMANDER_MAX_LEVEL':
                return { message: '指挥等级已达到上限', tone: 'warning' };
            case 'NETWORK_TIMEOUT':
                return {
                    message: '请求超时，请检查网络后重试',
                    tone: 'error',
                };
            case 'NETWORK_ERROR':
                return {
                    message: '网络连接失败，请检查网络后重试',
                    tone: 'error',
                };
            default:
                return { message: error.message, tone: 'error' };
        }
    }
    return { message: formatError(error), tone: 'error' };
}
