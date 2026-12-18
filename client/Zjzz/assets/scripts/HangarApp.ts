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
import { loadPrefab } from './core/PrefabLoader';
import { LoadoutHangarController } from './controllers/LoadoutHangarController';
import { AnimationCatalogManager } from './managers/AnimationCatalogManager';
import { LoadoutCatalogManager } from './managers/LoadoutCatalogManager';
import { LoadoutNetworkBackend } from './managers/LoadoutNetworkBackend';
import { LoadoutStore } from './managers/LoadoutStore';
import { NetworkManager } from './managers/NetworkManager';
import { LoadoutCombatModel } from './models/LoadoutCombatModel';
import {
    ArmorEquipmentDefinition,
    LoadoutEffectiveStats,
    LoadoutWeaponDefinition,
} from './models/LoadoutModel';
import { LoadoutHangarScreen } from './views/LoadoutHangarScreen';
import { BattleCommanderPrefab } from './views/prefabs/BattleCommanderPrefab';

const { ccclass } = _decorator;

@ccclass('HangarApp')
export class HangarApp extends Component {
    private controller: LoadoutHangarController | null = null;
    private commanderPrefab: Prefab | null = null;
    private commander: BattleCommanderPrefab | null = null;
    private screen: LoadoutHangarScreen | null = null;

    onLoad(): void {
        view.setDesignResolutionSize(1334, 750, ResolutionPolicy.FIXED_HEIGHT);
        const transform = this.node.getComponent(UITransform)
            ?? this.node.addComponent(UITransform);
        transform.setContentSize(1334, 750);
        void this.initialize().catch((error: unknown) => {
            console.error('[LoadoutHangar] 初始化失败', error);
        });
    }

    private async initialize(): Promise<void> {
        await AnimationCatalogManager.loadAll();
        const [
            catalogAsset,
            screenPrefab,
            commanderPrefab,
        ] = await Promise.all([
            this.loadJson('config/loadout.p0'),
            loadPrefab('ui/HangarUI/HangarUI'),
            loadPrefab('ui/BattleCommander/BattleCommander'),
        ]);
        const catalog = new LoadoutCatalogManager();
        catalog.load(catalogAsset);
        this.commanderPrefab = commanderPrefab;

        const screenNode = instantiate(screenPrefab);
        screenNode.parent = this.node;
        screenNode.setPosition(0, 0, 0);
        const screen = new LoadoutHangarScreen(screenNode, {
            selectSlot: (slot) => this.controller?.selectSlot(slot),
            selectTab: (tab) => this.controller?.selectTab(tab),
            selectCandidate: (itemId) => this.controller?.selectCandidate(itemId),
            confirmPart: () => {
                void this.controller?.confirmCandidate();
            },
            cancelPartPreview: () => this.controller?.cancelCandidate(),
            cyclePart: (direction) => this.controller?.cycleCandidate(direction),
            upgradeSlot: () => {
                void this.controller?.upgradeActiveSlot();
            },
            selectChipSocket: (index) => this.controller?.selectChipSocket(index),
            selectChip: (chipId) => this.controller?.selectChip(chipId),
            confirmChip: () => {
                void this.controller?.confirmChip();
            },
            removeChip: () => {
                void this.controller?.removeChip();
            },
            changeChipPage: (direction) => this.controller?.changeChipPage(direction),
            save: () => {
                void this.controller?.save();
            },
            openMain: () => {
                void this.openMain();
            },
        });
        this.screen = screen;

        const store = new LoadoutStore(sys.localStorage);
        let profile = store.load(catalog);
        const backend = new LoadoutNetworkBackend(
            new NetworkManager(sys.localStorage),
            catalog,
        );
        let startupStatus = '服务端未连接，当前显示本地缓存只读模式';
        try {
            const synced = await backend.load();
            profile = synced.profile;
            store.save(profile);
            startupStatus = synced.message;
        } catch (error: unknown) {
            console.warn('[LoadoutHangar] 服务端同步失败，使用本地缓存', error);
        }
        this.controller = new LoadoutHangarController(
            catalog,
            profile,
            store,
            screen,
            (armor, weapon, effective) => {
                this.syncPreview(armor, weapon, effective);
            },
            backend,
            false,
        );
        this.controller.initialize();
        screen.showStatus(startupStatus);
    }

    private async openMain(): Promise<void> {
        await this.controller?.save();
        void director.loadScene('Main');
    }

    private syncPreview(
        armor: ArmorEquipmentDefinition,
        weapon: LoadoutWeaponDefinition,
        effective: LoadoutEffectiveStats,
    ): void {
        if (!this.commander && this.commanderPrefab) {
            const anchor = this.node
                .getChildByName('HangarUI')
                ?.getChildByPath('PreviewPanel/PreviewAnchor') ?? null;
            if (!anchor) {
                throw new Error('机库缺少 PreviewPanel/PreviewAnchor 预览挂点');
            }
            const node = instantiate(this.commanderPrefab);
            node.parent = anchor;
            node.setPosition(0, 10, 0);
            node.setScale(4.4, 4.4, 1);
            const healthBar = node.getChildByName('HealthBar');
            if (healthBar) {
                healthBar.active = false;
            }
            this.commander = node.getComponent(BattleCommanderPrefab);
        }
        if (!this.commander) {
            return;
        }
        this.commander.setFaction('PLAYER');
        this.commander.applyLoadoutAppearance(new LoadoutCombatModel({
            armor,
            weapon,
            effective,
        }));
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
