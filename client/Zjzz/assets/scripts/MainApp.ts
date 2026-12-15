import {
    _decorator,
    Component,
    director,
    instantiate,
    Node,
    ResolutionPolicy,
    Prefab,
    sys,
    UITransform,
    view,
} from 'cc';
import { loadPrefab } from './core/PrefabLoader';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { ChapterStageManager } from './managers/ChapterStageManager';
import { NetworkManager, NetworkRequestError } from './managers/NetworkManager';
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
import type { BlueprintSelection } from './models/BlueprintModel';

const { ccclass } = _decorator;

const ARENA_STAGE = {
    configPath: 'config/stages/mission-v1/chapter-1-02-wasteland-relay',
    displayName: '废土中继站',
} as const;

const DEFAULT_SELECTION: BlueprintSelection = {
    core: 'core-r2',
    upper: 'upper-heavy',
    lower: 'lower-track',
    primaryWeapon: 'weapon-cannon',
    secondaryWeapon: 'weapon-missile',
    aux: 'aux-repair',
};

interface CommanderView {
    setFaction(faction: 'PLAYER' | 'ENEMY'): void;
    applyPartAppearance(selection: BlueprintSelection): void;
    setHealth(ratio: number): void;
    setFacing(radians: number): void;
}

@ccclass('MainApp')
export class MainApp extends Component {
    private network: NetworkManager | null = null;
    private mainUi: MainUIPrefab | null = null;
    private state: ServerPlayerState | null = null;
    private wallet: ServerWallet = { metal: 0, crystal: 0, version: 0 };
    private progress: ServerProgress = { ...DEFAULT_PROGRESS };
    private selectedChapterStageId: string | null = null;
    private commander: CommanderView | null = null;
    private commanderNode: Node | null = null;
    private idleElapsed = 0;

    onLoad(): void {
        view.setDesignResolutionSize(1334, 750, ResolutionPolicy.FIXED_HEIGHT);
        const transform = this.node.getComponent(UITransform)
            ?? this.node.addComponent(UITransform);
        transform.setContentSize(1334, 750);
        void this.initialize().catch((error: unknown) => {
            console.error('[Main] 初始化失败', error);
        });
    }

    update(deltaSeconds: number): void {
        if (!this.commanderNode) {
            return;
        }
        this.idleElapsed += deltaSeconds;
        this.commanderNode.setPosition(
            0,
            Math.sin(this.idleElapsed * 1.45) * 4,
            0,
        );
        this.commander?.setFacing(Math.sin(this.idleElapsed * 0.35) * 0.035);
    }

    private async initialize(): Promise<void> {
        await AnimationCatalogManager.loadAll();
        const [prefab, commanderPrefab] = await Promise.all([
            loadPrefab('ui/MainUI/MainUI'),
            loadPrefab('ui/BattleCommander/BattleCommander'),
        ]);
        const node = instantiate(prefab as Prefab);
        node.parent = this.node;
        node.setPosition(0, 0, 0);
        const mainUi = node.getComponent(MainUIPrefab);
        if (!mainUi) {
            throw new Error('MainUI 预制体缺少 MainUIPrefab');
        }
        this.mainUi = mainUi;
        const anchor = node.getChildByName('MechAnchor');
        if (!anchor) {
            throw new Error('MainUI 缺少 MechAnchor');
        }
        const commanderNode = instantiate(commanderPrefab as Prefab);
        commanderNode.parent = anchor;
        commanderNode.setPosition(0, 20, 0);
        commanderNode.setScale(6, 6, 1);
        const healthBar = commanderNode.getChildByName('HealthBar');
        if (healthBar) {
            healthBar.active = false;
        }
        this.commanderNode = commanderNode;
        this.commander = commanderNode.getComponent(
            'BattleCommanderPrefab',
        ) as unknown as CommanderView | null;
        this.commander?.setFaction('PLAYER');
        this.commander?.setHealth(1);
        this.applyCommanderAppearance(DEFAULT_SELECTION);
        this.network = new NetworkManager(sys.localStorage);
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
                void this.runProgressAction('repair');
            },
            claimSupply: () => {
                void this.runProgressAction('supply');
            },
            upgrade: () => {
                void this.runProgressAction('upgrade');
            },
        });
        await this.refresh();
    }

    private async refresh(): Promise<void> {
        if (!this.network) {
            return;
        }
        try {
            const state = await this.network.loadPlayerState();
            this.applyServerState(state);
            this.mainUi?.showStatus('基地在线，等待新的作战指令');
        } catch (error: unknown) {
            this.mainUi?.showStatus(
                `服务端离线：${formatError(error)}；可使用本地演示数据`,
            );
            this.renderHome('离线机师');
        }
    }

    private async openArena(): Promise<void> {
        if (!this.network) {
            return;
        }
        try {
            this.mainUi?.showStatus('正在连接异步竞技场...');
            const board = await this.network.loadArenaOpponents();
            this.progress.arenaRating = board.arenaRating;
            this.renderHome();
            this.mainUi?.showArena(board);
        } catch (error: unknown) {
            this.mainUi?.showStatus(`竞技场不可用：${formatError(error)}`);
        }
    }

    private async runProgressAction(
        action: 'repair' | 'supply' | 'upgrade',
    ): Promise<void> {
        if (!this.network) {
            return;
        }
        try {
            this.mainUi?.showStatus(
                action === 'repair'
                    ? '正在维修主机甲...'
                    : action === 'supply'
                        ? '正在领取资源补给...'
                        : '正在升级指挥核心...',
            );
            const result = action === 'repair'
                ? await this.network.repairCommander()
                : action === 'supply'
                    ? await this.network.claimSupply()
                    : await this.network.upgradeCommander();
            this.wallet = result.wallet;
            this.progress = result.progress;
            this.renderHome();
            this.mainUi?.showStatus(result.message);
        } catch (error: unknown) {
            this.mainUi?.showStatus(formatError(error));
        }
    }

    private selectChapterStage(stage: ChapterStageState): void {
        const state = ChapterStageManager.state(this.progress, stage.id);
        if (!state?.unlocked) {
            this.mainUi?.showStatus(
                state?.lockedBy
                    ? `关卡尚未解锁：请先通关 ${state.lockedBy}`
                    : '关卡尚未解锁',
            );
            return;
        }
        this.selectedChapterStageId = state.id;
        this.saveChapterSelection(state);
        this.renderHome();
        this.mainUi?.showStatus(
            `已选择 1-${state.stageNumber} ${state.displayName}：${state.objective}`,
        );
    }

    private launchSelectedChapterStage(): void {
        const state = this.currentChapterState();
        if (!state?.unlocked) {
            this.mainUi?.showStatus('当前章节关卡尚未解锁');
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
            this.mainUi?.showStatus(
                state?.lockedBy
                    ? `关卡尚未解锁：请先通关 ${state.lockedBy}`
                    : '关卡尚未解锁',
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
        this.mainUi?.render(nickname, this.wallet, this.progress, states);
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
        this.renderHome(state.nickname);
        this.applyCommanderAppearance(
            state.blueprint?.selection ?? DEFAULT_SELECTION,
        );
    }

    private applyCommanderAppearance(selection: BlueprintSelection): void {
        this.commander?.applyPartAppearance(selection);
    }
}

function formatError(error: unknown): string {
    if (error instanceof NetworkRequestError) {
        return error.message;
    }
    return error instanceof Error ? error.message : '未知错误';
}
