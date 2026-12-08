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
import { NetworkManager, NetworkRequestError } from './managers/NetworkManager';
import {
    DEFAULT_STAGE_SELECTION,
    StageSelectionStore,
} from './managers/StageSelectionStore';
import {
    DEFAULT_PROGRESS,
} from './models/P1Model';
import type { ArenaOpponent } from './models/P1Model';
import type { ServerProgress } from './models/P1Model';
import type { ServerPlayerState, ServerWallet } from './models/ServerModel';
import { MainUIPrefab } from './views/prefabs/MainUIPrefab';
import type { BlueprintSelection } from './models/BlueprintModel';

const { ccclass } = _decorator;

const P1_STAGE = {
    configPath: 'config/stages/p1-01-wasteland-relay',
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
        commanderNode.setScale(4.75, 4.75, 1);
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
            launchCampaign: () => this.launchStage({
                ...DEFAULT_STAGE_SELECTION,
            }),
            launchExpedition: () => this.launchStage({
                ...P1_STAGE,
                battleStageId: 'p1-01-wasteland-relay',
                mode: 'EXPEDITION',
            }),
            openArena: () => {
                void this.openArena();
            },
            challenge: (opponent) => this.launchStage({
                ...P1_STAGE,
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
            this.mainUi?.render(
                '离线机师',
                this.wallet,
                this.progress,
            );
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
            this.mainUi?.render(
                this.state?.nickname ?? '开发机师',
                this.wallet,
                this.progress,
            );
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
            this.mainUi?.render(
                this.state?.nickname ?? '开发机师',
                this.wallet,
                this.progress,
            );
            this.mainUi?.showStatus(result.message);
        } catch (error: unknown) {
            this.mainUi?.showStatus(formatError(error));
        }
    }

    private launchStage(selection: {
        configPath: string;
        battleStageId: string;
        displayName: string;
        mode: 'CAMPAIGN' | 'EXPEDITION' | 'ARENA';
    }): void {
        new StageSelectionStore(sys.localStorage).save(selection);
        void director.loadScene('WarTest');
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
        this.mainUi?.render(state.nickname, this.wallet, this.progress);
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
