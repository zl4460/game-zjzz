import {
    _decorator,
    BlockInputEvents,
    Color,
    Component,
    Label,
    Node,
    Sprite,
} from 'cc';
import { ItemCatalogManager } from '../managers/ItemCatalogManager';
import { loadItemIcon } from '../managers/ItemIconManager';
import { CALIBRATION_CHIP_ID } from '../managers/PartGrowthRules';
import {
    ItemCategory,
    ItemModel,
} from '../models/ItemModel';
import { ServerWallet } from '../models/ServerModel';

const { ccclass } = _decorator;

export type WarehouseCategory = 'all' | ItemCategory;

interface WarehouseItemDefinition {
    id: string;
    name: string;
    category: ItemCategory;
    icon: string | null;
    description: string;
    source: string;
    usage: string;
}

interface WarehouseItemEntry {
    definition: WarehouseItemDefinition;
    quantity: number;
}

const CATEGORY_LABELS: Record<ItemCategory, string> = {
    material: '材料',
    chip: '芯片',
    consumable: '消耗品',
    fragment: '碎片',
    medal: '勋章',
};

const CATEGORY_BY_TAB: Record<string, WarehouseCategory> = {
    TabAll: 'all',
    TabMaterial: 'material',
    TabChip: 'chip',
    TabConsumable: 'consumable',
    TabFragment: 'fragment',
    TabMedal: 'medal',
};

@ccclass('WarehousePanel')
export class WarehousePanel extends Component {
    private initialized = false;
    private mask: Node | null = null;
    private closeButton: Node | null = null;
    private summaryLabel: Label | null = null;
    private emptyItemsLabel: Label | null = null;
    private gridCountLabel: Label | null = null;
    private emptyDetailNode: Node | null = null;
    private detailSlot: Node | null = null;
    private detailIcon: Sprite | null = null;
    private detailName: Label | null = null;
    private detailCount: Label | null = null;
    private detailCategory: Label | null = null;
    private detailDescription: Label | null = null;
    private detailSource: Label | null = null;
    private detailUsage: Label | null = null;
    private pagePreviousButton: Node | null = null;
    private pageNextButton: Node | null = null;
    private pageLabel: Label | null = null;
    private catalog: ItemCatalogManager | null = null;
    private readonly tabButtons = new Map<WarehouseCategory, Node>();
    private readonly itemOrder = new Map<string, number>();
    private readonly itemCards: Array<{
        node: Node;
        glow: Node | null;
        icon: Sprite | null;
        name: Label | null;
        count: Label | null;
        category: Label | null;
        itemId: string | null;
    }> = [];
    private itemInventory: Readonly<Record<string, number>> = {};
    private activeCategory: WarehouseCategory = 'all';
    private selectedItemId: string | null = null;
    private pageIndex = 0;
    private closeCallback: (() => void) | null = null;

    onLoad(): void {
        this.initialize();
    }

    initialize(): void {
        if (this.initialized) {
            return;
        }
        this.initialized = true;
        const panel = this.node.getChildByName('Panel');
        this.mask = this.node.getChildByName('Mask');
        this.closeButton = panel?.getChildByName('CloseButton') ?? null;
        this.summaryLabel = panel
            ?.getChildByName('SummaryLabel')
            ?.getComponent(Label) ?? null;
        this.emptyItemsLabel = panel
            ?.getChildByName('ItemGrid')
            ?.getChildByName('EmptyItemsLabel')
            ?.getComponent(Label) ?? null;
        this.gridCountLabel = panel
            ?.getChildByName('ItemGrid')
            ?.getChildByName('GridCountLabel')
            ?.getComponent(Label) ?? null;
        const grid = panel?.getChildByName('ItemGrid');
        this.pagePreviousButton = grid?.getChildByName('PagePrevButton') ?? null;
        this.pageNextButton = grid?.getChildByName('PageNextButton') ?? null;
        this.pageLabel = grid?.getChildByName('PageLabel')?.getComponent(Label)
            ?? null;
        const detail = panel?.getChildByName('DetailPane');
        this.emptyDetailNode = detail?.getChildByName('EmptyDetail') ?? null;
        this.detailSlot = detail?.getChildByName('DetailSlot') ?? null;
        this.detailIcon = detail
            ?.getChildByName('DetailIcon')
            ?.getComponent(Sprite) ?? null;
        this.detailName = detail?.getChildByName('DetailName')?.getComponent(Label)
            ?? null;
        this.detailCount = detail
            ?.getChildByName('DetailCount')
            ?.getComponent(Label) ?? null;
        this.detailCategory = detail
            ?.getChildByName('DetailCategory')
            ?.getComponent(Label) ?? null;
        this.detailDescription = detail
            ?.getChildByName('DetailDescription')
            ?.getComponent(Label) ?? null;
        this.detailSource = detail
            ?.getChildByName('DetailSource')
            ?.getComponent(Label) ?? null;
        this.detailUsage = detail
            ?.getChildByName('DetailUsage')
            ?.getComponent(Label) ?? null;

        if (this.mask) {
            const blocker = this.mask.getComponent(BlockInputEvents)
                ?? this.mask.addComponent(BlockInputEvents);
            blocker.enabled = true;
            this.mask.on(Node.EventType.TOUCH_END, this.close, this);
        }
        this.closeButton?.on(Node.EventType.TOUCH_END, this.close, this);
        this.pagePreviousButton?.on(
            Node.EventType.TOUCH_END,
            () => this.changePage(-1),
        );
        this.pageNextButton?.on(
            Node.EventType.TOUCH_END,
            () => this.changePage(1),
        );

        const tabRow = panel?.getChildByName('TabRow');
        for (const nodeName of Object.keys(CATEGORY_BY_TAB)) {
            const tab = tabRow?.getChildByName(nodeName) ?? null;
            if (!tab) {
                continue;
            }
            const category = CATEGORY_BY_TAB[nodeName];
            this.tabButtons.set(category, tab);
            tab.on(Node.EventType.TOUCH_END, () => {
                this.selectCategory(category);
            });
        }

        this.itemCards.length = 0;
        for (let index = 1; index <= 20; index += 1) {
            const cardNode = grid?.getChildByName(`ItemCard${index}`) ?? null;
            if (!cardNode) {
                continue;
            }
            const card = {
                node: cardNode,
                glow: cardNode.getChildByName('CardGlow'),
                icon: cardNode.getChildByName('CardIcon')?.getComponent(Sprite)
                    ?? null,
                name: cardNode.getChildByName('CardName')?.getComponent(Label)
                    ?? null,
                count: cardNode.getChildByName('CardCount')?.getComponent(Label)
                    ?? null,
                category: cardNode.getChildByName('CardCategory')?.getComponent(Label)
                    ?? null,
                itemId: null as string | null,
            };
            cardNode.on(Node.EventType.TOUCH_END, () => {
                if (card.itemId) {
                    this.selectItem(card.itemId);
                }
            });
            this.itemCards.push(card);
        }
    }

    open(
        wallet: ServerWallet,
        itemInventory: Readonly<Record<string, number>>,
        onClose?: () => void,
    ): void {
        this.initialize();
        this.node.active = true;
        this.itemInventory = { ...itemInventory };
        this.closeCallback = onClose ?? null;
        this.activeCategory = 'all';
        this.pageIndex = 0;
        const visibleItems = this.visibleItems();
        this.selectedItemId = visibleItems[0]?.definition.id ?? null;
        this.renderSummary(wallet);
        this.renderTabs();
        this.renderItems();
        this.renderDetail();
    }

    configure(catalog: ItemCatalogManager): void {
        this.catalog = catalog;
        this.itemOrder.clear();
        catalog.all.forEach((item, index) => {
            this.itemOrder.set(item.id, index);
        });
        if (this.node?.active) {
            this.pageIndex = 0;
            const visible = this.visibleItems();
            this.selectedItemId = visible[0]?.definition.id ?? null;
            this.renderItems();
            this.renderDetail();
        }
    }

    close(): void {
        if (!this.node.active) {
            return;
        }
        this.node.active = false;
        const callback = this.closeCallback;
        this.closeCallback = null;
        callback?.();
    }

    private selectCategory(category: WarehouseCategory): void {
        this.activeCategory = category;
        this.pageIndex = 0;
        const visible = this.visibleItems();
        this.selectedItemId = visible[0]?.definition.id ?? null;
        this.renderTabs();
        this.renderItems();
        this.renderDetail();
    }

    private selectItem(itemId: string): void {
        this.selectedItemId = itemId;
        this.renderItems();
        this.renderDetail();
    }

    private visibleItems(): WarehouseItemEntry[] {
        const entries: WarehouseItemEntry[] = [];
        for (const itemId of Object.keys(this.itemInventory)) {
            const quantity = this.itemInventory[itemId] ?? 0;
            if (quantity <= 0) {
                continue;
            }
            const definition = this.definitionFor(itemId);
            if (!definition) {
                continue;
            }
            if (
                this.activeCategory !== 'all'
                && definition.category !== this.activeCategory
            ) {
                continue;
            }
            entries.push({ definition, quantity });
        }
        entries.sort((left, right) => {
            const leftIndex = this.itemOrder.get(left.definition.id) ?? 9999;
            const rightIndex = this.itemOrder.get(right.definition.id) ?? 9999;
            return leftIndex - rightIndex
                || left.definition.name.localeCompare(right.definition.name);
        });
        return entries;
    }

    private definitionFor(itemId: string): WarehouseItemDefinition | null {
        const item = this.catalog?.get(itemId) ?? null;
        return item
            ? warehouseDefinition(item)
            : dynamicDefinition(itemId);
    }

    private changePage(direction: -1 | 1): void {
        const pageCount = Math.max(
            1,
            Math.ceil(this.visibleItems().length / Math.max(1, this.itemCards.length)),
        );
        const next = Math.max(
            0,
            Math.min(pageCount - 1, this.pageIndex + direction),
        );
        if (next === this.pageIndex) {
            return;
        }
        this.pageIndex = next;
        const visible = this.visibleItems();
        this.selectedItemId = visible[this.pageIndex * this.itemCards.length]
            ?.definition.id ?? null;
        this.renderItems();
        this.renderDetail();
    }

    private renderSummary(wallet: ServerWallet): void {
        const calibration = this.itemInventory[CALIBRATION_CHIP_ID] ?? 0;
        const tactical = this.catalog
            ?.byCategory('chip')
            .reduce(
                (total, chip) => total + (this.itemInventory[chip.id] ?? 0),
                0,
            )
            ?? Object.keys(this.itemInventory)
                .filter((itemId) => itemId.startsWith('chip-'))
                .reduce((total, itemId) => total + (this.itemInventory[itemId] ?? 0), 0);
        if (this.summaryLabel) {
            this.summaryLabel.string = `金属 ${formatAmount(wallet.metal)}   `
                + `晶体 ${formatAmount(wallet.crystal)}   `
                + `校准芯片 ${calibration}   战术芯片 ${tactical}`;
        }
    }

    private renderTabs(): void {
        this.tabButtons.forEach((tab, category) => {
            const highlight = tab.getChildByName('Highlight');
            if (highlight) {
                highlight.active = category === this.activeCategory;
            }
            const label = tab.getChildByName('Label')?.getComponent(Label) ?? null;
            if (label) {
                label.color = category === this.activeCategory
                    ? new Color(238, 247, 252, 255)
                    : new Color(174, 198, 212, 255);
            }
        });
    }

    private renderItems(): void {
        const items = this.visibleItems();
        const pageSize = Math.max(1, this.itemCards.length);
        const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
        this.pageIndex = Math.max(0, Math.min(pageCount - 1, this.pageIndex));
        const pageStart = this.pageIndex * pageSize;
        const pageItems = items.slice(pageStart, pageStart + pageSize);
        const visibleCount = pageItems.length;
        this.itemCards.forEach((card, index) => {
            const entry = pageItems[index];
            const visible = index < visibleCount && Boolean(entry);
            card.node.active = visible;
            card.itemId = visible && entry ? entry.definition.id : null;
            if (!visible || !entry) {
                return;
            }
            const definition = entry.definition;
            const selected = definition.id === this.selectedItemId;
            if (card.glow) {
                card.glow.active = selected;
            }
            if (card.icon) {
                card.icon.spriteFrame = null;
                card.icon.color = Color.WHITE;
                if (definition.icon) {
                    loadItemIcon(definition.icon, (frame) => {
                        if (card.itemId === definition.id && card.icon) {
                            card.icon.spriteFrame = frame;
                        }
                    });
                }
            }
            if (card.name) {
                card.name.string = definition.name;
            }
            if (card.count) {
                card.count.string = `×${entry.quantity}`;
            }
            if (card.category) {
                card.category.string = CATEGORY_LABELS[definition.category];
            }
        });
        if (this.emptyItemsLabel) {
            this.emptyItemsLabel.node.active = visibleCount === 0;
        }
        if (this.gridCountLabel) {
            this.gridCountLabel.string = `共 ${items.length} 项`;
        }
        if (this.pageLabel) {
            this.pageLabel.string = items.length === 0
                ? '0/0'
                : `${this.pageIndex + 1}/${pageCount}`;
        }
        this.tintPageButton(
            this.pagePreviousButton,
            items.length > 0 && this.pageIndex > 0,
        );
        this.tintPageButton(
            this.pageNextButton,
            items.length > 0 && this.pageIndex < pageCount - 1,
        );
    }

    private tintPageButton(node: Node | null, enabled: boolean): void {
        const sprite = node?.getComponent(Sprite) ?? null;
        if (sprite) {
            sprite.color = enabled
                ? new Color(255, 255, 255, 255)
                : new Color(120, 132, 142, 190);
        }
    }

    private renderDetail(): void {
        const items = this.visibleItems();
        const selected = this.selectedItemId
            ? items.find((entry) => entry.definition.id === this.selectedItemId)
            : null;
        if (!selected) {
            if (this.emptyDetailNode) {
                this.emptyDetailNode.active = true;
            }
            if (this.detailSlot) {
                this.detailSlot.active = false;
            }
            if (this.detailIcon) {
                this.detailIcon.spriteFrame = null;
                this.detailIcon.node.active = false;
            }
            this.setDetailText('', '', '', '', '', '');
            return;
        }
        if (this.emptyDetailNode) {
            this.emptyDetailNode.active = false;
        }
        if (this.detailSlot) {
            this.detailSlot.active = true;
        }
        const definition = selected.definition;
        if (this.detailIcon) {
            this.detailIcon.node.active = true;
            this.detailIcon.spriteFrame = null;
            this.detailIcon.color = Color.WHITE;
            if (definition.icon) {
                loadItemIcon(definition.icon, (frame) => {
                    if (
                        this.selectedItemId === definition.id
                        && this.detailIcon
                    ) {
                        this.detailIcon.spriteFrame = frame;
                    }
                });
            }
        }
        this.setDetailText(
            definition.name,
            `数量：${selected.quantity}`,
            `分类：${CATEGORY_LABELS[definition.category]}`,
            `说明：${definition.description}`,
            `来源：${definition.source}`,
            `用途：${definition.usage}`,
        );
    }

    private setDetailText(
        name: string,
        count: string,
        category: string,
        description: string,
        source: string,
        usage: string,
    ): void {
        if (this.detailName) {
            this.detailName.string = name;
        }
        if (this.detailCount) {
            this.detailCount.string = count;
        }
        if (this.detailCategory) {
            this.detailCategory.string = category;
        }
        if (this.detailDescription) {
            this.detailDescription.string = description;
        }
        if (this.detailSource) {
            this.detailSource.string = source;
        }
        if (this.detailUsage) {
            this.detailUsage.string = usage;
        }
    }
}

function warehouseDefinition(item: ItemModel): WarehouseItemDefinition {
    return {
        id: item.id,
        name: item.name,
        category: item.category,
        icon: item.icon,
        description: item.description,
        source: item.source,
        usage: item.usage,
    };
}

function dynamicDefinition(itemId: string): WarehouseItemDefinition | null {
    if (itemId.startsWith('part_fragment:')) {
        const suffix = itemId.slice('part_fragment:'.length);
        return {
            id: itemId,
            name: `部件碎片 · ${suffix}`,
            category: 'fragment',
            icon: null,
            description: '用于解锁对应部件蓝图。',
            source: '关卡首通、重复战斗、竞技宝箱（待接入）',
            usage: '在仓库中解锁部件',
        };
    }
    if (itemId.startsWith('unit_data:')) {
        const suffix = itemId.slice('unit_data:'.length);
        return {
            id: itemId,
            name: `兵种数据 · ${suffix}`,
            category: 'material',
            icon: null,
            description: '用于提升对应兵种科技等级。',
            source: '关卡首通、重复战斗（待接入）',
            usage: '兵种科技升级',
        };
    }
    return null;
}

function formatAmount(value: number): string {
    return Math.round(value)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
