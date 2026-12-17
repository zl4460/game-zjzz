import {
    _decorator,
    Component,
    director,
    instantiate,
    JsonAsset,
    Node,
    Prefab,
    ResolutionPolicy,
    resources,
    sys,
    UITransform,
    view,
} from 'cc';
import { HangarController } from './controllers/HangarController';
import { PartCatalogJson } from './models/PartModel';
import { MechBlueprintModel } from './models/BlueprintModel';
import { AssemblyManager } from './managers/AssemblyManager';
import { BlueprintStore } from './managers/BlueprintStore';
import { CatalogManager } from './managers/CatalogManager';
import { PlayerManager } from './managers/PlayerManager';
import { PlayerModel } from './models/PlayerModel';
import { loadPrefab } from './core/PrefabLoader';
import { BattleCommanderPrefab } from './views/prefabs/BattleCommanderPrefab';
import { HangarScreenPrefab } from './views/prefabs/HangarScreenPrefab';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { NetworkManager, NetworkRequestError } from './managers/NetworkManager';
import {
    blueprintFromServer,
    playerFromServerState,
    ServerPlayerState,
    ServerPartAction,
} from './models/ServerModel';
import { UiFeedback } from './views/UiFeedback';

const { ccclass } = _decorator;

const DEFAULT_BLUEPRINT: ConstructorParameters<typeof MechBlueprintModel>[1] = {
    core: 'core-r2',
    upper: 'upper-heavy',
    lower: 'lower-track',
    primaryWeapon: 'weapon-cannon',
    secondaryWeapon: 'weapon-missile',
    aux: 'aux-repair',
};

@ccclass('HangarApp')
export class HangarApp extends Component {
    private controller: HangarController | null = null;
    private commanderPrefab: Prefab | null = null;
    private commander: BattleCommanderPrefab | null = null;
    private screen: HangarScreenPrefab | null = null;
    private network: NetworkManager | null = null;
    private remoteState: ServerPlayerState | null = null;
    private catalog: CatalogManager | null = null;
    private syncingBlueprint = false;
    private chipActionInFlight = false;
    private feedback: UiFeedback | null = null;
    private players: PlayerManager | null = null;

    onLoad(): void {
        view.setDesignResolutionSize(1334, 750, ResolutionPolicy.FIXED_HEIGHT);
        const transform = this.node.getComponent(UITransform)
            ?? this.node.addComponent(UITransform);
        transform.setContentSize(1334, 750);
        void this.initialize().catch((error: unknown) => {
            console.error('[Hangar] 初始化失败', error);
        });
    }

    private async initialize(): Promise<void> {
        await AnimationCatalogManager.loadAll();
        const [
            catalogAsset,
            screenPrefab,
            commanderPrefab,
            feedbackPrefab,
        ] = await Promise.all([
            this.loadJson('config/parts.p0'),
            loadPrefab('ui/HangarUI/HangarUI'),
            loadPrefab('ui/BattleCommander/BattleCommander'),
            loadPrefab('ui/Common/UiFeedback'),
        ]);

        const catalog = new CatalogManager();
        catalog.load(catalogAsset as unknown as PartCatalogJson);
        this.catalog = catalog;
        const store = new BlueprintStore(sys.localStorage);
        const localBlueprint = store.load()
            ?? new MechBlueprintModel('P0 标准主机甲', { ...DEFAULT_BLUEPRINT });
        let player = this.createLocalPlayer(catalog);
        let blueprint = localBlueprint;
        const network = new NetworkManager(sys.localStorage);
        this.network = network;
        try {
            const state = await network.loadPlayerState();
            if (state.configVersion !== catalog.version) {
                throw new Error(
                    `客户端配置 ${catalog.version} 与服务端 ${state.configVersion} 不一致`,
                );
            }
            this.remoteState = state;
            player = playerFromServerState(state);
            if (state.blueprint) {
                blueprint = blueprintFromServer(state.blueprint);
                store.save(blueprint);
            }
        } catch (error: unknown) {
            console.warn('[Hangar] 服务端不可用，使用本地蓝图', error);
        }
        const players = new PlayerManager();
        players.replace(player);
        this.players = players;

        this.commanderPrefab = commanderPrefab;

        const screenNode = instantiate(screenPrefab);
        screenNode.parent = this.node;
        screenNode.setPosition(0, 0, 0);
        const screen = screenNode.getComponent(HangarScreenPrefab);
        if (!screen) {
            throw new Error('HangarUI 预制体缺少 HangarScreenPrefab');
        }
        this.screen = screen;
        const feedbackNode = instantiate(feedbackPrefab);
        feedbackNode.parent = this.node;
        feedbackNode.setPosition(0, 0, 0);
        this.feedback = feedbackNode.getComponent(UiFeedback)
            ?? feedbackNode.addComponent(UiFeedback);
        screen.setPreviewRenderer((selection) => {
            this.syncPreview(selection);
        });
        screen.bindActions({
            selectSlot: (slot) => this.controller?.selectSlot(slot),
            selectCandidate: (partId) => this.controller?.selectCandidate(partId),
            confirmPart: () => {
                this.controller?.confirmCandidate();
            },
            cancelPartPreview: () => {
                this.controller?.cancelCandidate();
            },
            cyclePart: (direction) => this.controller?.cyclePart(direction),
            upgradeSlot: () => {
                void this.upgradeActiveSlot();
            },
            selectChipSocket: (socketIndex) => {
                this.controller?.selectChipSocket(socketIndex);
            },
            selectChip: (chipId) => {
                this.controller?.selectChip(chipId);
            },
            confirmChip: (socketIndex, chipId) => {
                void this.confirmChip(socketIndex, chipId);
            },
            removeChip: (socketIndex) => {
                void this.removeChip(socketIndex);
            },
            save: () => {
                void this.persistBlueprint();
            },
            openMain: () => {
                void this.returnToMain();
            },
        });

        this.controller = new HangarController(
            catalog,
            new AssemblyManager(catalog),
            players,
            screen,
            blueprint,
            store,
        );
        this.controller.initialize();
        if (this.remoteState) {
            screen.showSaveStatus('已加载服务端蓝图');
        }
    }

    private syncPreview(selection: MechBlueprintModel['selection']): void {
        if (!this.commander && this.commanderPrefab) {
            const node = instantiate(this.commanderPrefab);
            const previewAnchor = this.node
                .getChildByName('HangarUI')
                ?.getChildByPath('PreviewPanel/PreviewAnchor') ?? null;
            if (!previewAnchor) {
                throw new Error('机库缺少 PreviewPanel/PreviewAnchor 预览挂点');
            }
            node.parent = previewAnchor;
            node.setPosition(0, 8, 0);
            node.setScale(5.2, 5.2, 1);
            const healthBar = node.getChildByName('HealthBar');
            if (healthBar) {
                healthBar.active = false;
            }
            this.commander = node.getComponent(BattleCommanderPrefab);
        }
        if (this.commander) {
            this.commander.setFaction('PLAYER');
            this.commander.applyPartAppearance(selection);
        }
    }

    private async upgradeActiveSlot(): Promise<void> {
        const slotKey = this.controller?.activeSlotKey;
        if (!slotKey || !this.network) {
            return;
        }
        this.feedback?.showLoading('正在强化', '正在提升槽位等级');
        try {
            const result = await this.network.upgradeSlot(slotKey);
            this.feedback?.hideLoading();
            this.applyPartAction(result);
            this.feedback?.toast(result.message, 'success');
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            this.feedback?.toast(formatHangarActionError(error), 'warning');
            await this.reloadRemoteState();
        }
    }

    private async confirmChip(
        socketIndex: number,
        chipId: string,
    ): Promise<void> {
        const partId = this.controller?.activePartId;
        if (
            !partId
            || !this.network
            || this.chipActionInFlight
            || this.controller?.selectedChipSocket !== socketIndex
            || this.controller?.selectedChip !== chipId
        ) {
            return;
        }
        const replacing = Boolean(
            this.players?.player?.chipAt(partId, socketIndex),
        );
        const action = replacing ? '替换' : '嵌入';
        this.chipActionInFlight = true;
        this.feedback?.showLoading(
            `正在${action}`,
            `正在${action}战术芯片`,
        );
        try {
            const result = await this.network.equipChip(
                partId,
                socketIndex,
                chipId,
            );
            this.feedback?.hideLoading();
            this.applyPartAction(result);
            this.feedback?.toast(result.message, 'success');
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            this.feedback?.toast(formatHangarActionError(error), 'warning');
            await this.reloadRemoteState();
        } finally {
            this.chipActionInFlight = false;
        }
    }

    private async removeChip(socketIndex: number): Promise<void> {
        const partId = this.controller?.activePartId;
        if (!partId || !this.network || this.chipActionInFlight) {
            return;
        }
        this.chipActionInFlight = true;
        this.feedback?.showLoading('正在卸下', '正在取下战术芯片');
        try {
            const result = await this.network.removeChip(partId, socketIndex);
            this.feedback?.hideLoading();
            this.applyPartAction(result);
            this.feedback?.toast(result.message, 'success');
        } catch (error: unknown) {
            this.feedback?.hideLoading();
            this.feedback?.toast(formatHangarActionError(error), 'warning');
            await this.reloadRemoteState();
        } finally {
            this.chipActionInFlight = false;
        }
    }

    private applyPartAction(result: ServerPartAction): void {
        const player = this.players?.player;
        if (player) {
            player.wallet = {
                metal: result.wallet.metal,
                crystal: result.wallet.crystal,
            };
            player.replaceItemInventory(result.itemInventory);
            player.replacePartGrowth(result.slotLevels, result.partSockets);
        }
        if (this.remoteState) {
            this.remoteState.wallet = { ...result.wallet };
            this.remoteState.itemInventory = { ...result.itemInventory };
            this.remoteState.slotLevels = { ...result.slotLevels };
            this.remoteState.partSockets = { ...result.partSockets };
        }
        this.controller?.refreshView();
    }

    private async reloadRemoteState(): Promise<void> {
        if (!this.network || !this.players) {
            return;
        }
        try {
            const state = await this.network.loadPlayerState();
            this.remoteState = state;
            this.players.replace(playerFromServerState(state));
            this.controller?.refreshView();
        } catch {
            // Keep the current local snapshot when refresh also fails.
        }
    }

    private async persistBlueprint(): Promise<boolean> {
        if (!this.controller?.save()) {
            return false;
        }
        const blueprint = this.controller.currentBlueprint;
        if (!this.network) {
            return true;
        }
        if (this.syncingBlueprint) {
            return false;
        }
        this.syncingBlueprint = true;
        this.feedback?.showLoading('正在保存', '同步蓝图到服务端');
        try {
            if (!this.remoteState) {
                const state = await this.network.loadPlayerState();
                if (!this.catalog || state.configVersion !== this.catalog.version) {
                    throw new Error('客户端与服务端部件配置版本不一致');
                }
                this.remoteState = state;
                if (state.blueprint) {
                    blueprint.id = state.blueprint.id;
                    blueprint.version = state.blueprint.version;
                }
            }
            if (blueprint.id === null) {
                throw new Error('服务端未返回可保存的蓝图 ID');
            }
            const result = await this.network.saveBlueprint(
                blueprint,
                this.remoteState.configVersion,
            );
            blueprint.id = result.id;
            blueprint.name = result.name;
            blueprint.version = result.version;
            blueprint.authoritativeStats = { ...result.stats };
            new BlueprintStore(sys.localStorage).save(blueprint);
            this.screen?.showSaveStatus('蓝图已同步到服务端');
            this.feedback?.toast('蓝图已同步到服务端', 'success');
            return true;
        } catch (error: unknown) {
            const message = formatError(error);
            console.warn('[Hangar] 服务端蓝图保存失败', error);
            this.screen?.showSaveStatus(
                `服务端保存失败：${message}；本地草稿已保留`,
            );
            this.feedback?.toast(
                `服务端保存失败：${message}；本地草稿已保留`,
                'warning',
                3.2,
            );
            return true;
        } finally {
            this.feedback?.hideLoading();
            this.syncingBlueprint = false;
        }
    }

    private async returnToMain(): Promise<void> {
        if (!await this.persistBlueprint()) {
            this.feedback?.toast('蓝图不合法，请修正后再返回主城', 'warning');
            return;
        }
        void director.loadScene('Main');
    }

    private createLocalPlayer(catalog: CatalogManager): PlayerModel {
        const player = new PlayerModel(1, '开发机师');
        const inventory: Record<string, number> = {};
        for (const part of catalog.all) {
            inventory[part.id] = 1;
        }
        player.replaceInventory(inventory);
        return player;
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
        const details = error.details as { errors?: unknown } | null;
        if (details && Array.isArray(details.errors)) {
            const reasons = details.errors
                .filter((value): value is string => typeof value === 'string')
                .join('；');
            if (reasons) {
                return `${error.message}：${reasons}`;
            }
        }
        return error.message;
    }
    return error instanceof Error ? error.message : '未知网络错误';
}

function formatHangarActionError(error: unknown): string {
    if (error instanceof NetworkRequestError) {
        switch (error.code) {
            case 'SLOT_LEVEL_LIMIT':
                return '槽位已达到安全等级上限';
            case 'RESOURCE_INSUFFICIENT':
                return '槽位强化所需金属、晶体或校准芯片不足';
            case 'SOCKET_LOCKED':
                return '芯片槽尚未解锁，请先强化部件';
            case 'CHIP_TYPE_MISMATCH':
                return '当前部件不支持该类型芯片';
            case 'CHIP_NOT_OWNED':
                return '芯片库存不足';
            case 'SOCKET_EMPTY':
                return '芯片槽为空';
            case 'NETWORK_TIMEOUT':
                return '请求超时，请检查网络后重试';
            case 'NETWORK_ERROR':
                return '网络连接失败，请检查网络后重试';
            default:
                return error.message;
        }
    }
    return formatError(error);
}
