import {
    _decorator,
    BlockInputEvents,
    Color,
    Component,
    Label,
    Node,
    Sprite,
} from 'cc';
import { ServerWallet } from '../models/ServerModel';
import {
    CALIBRATION_CHIP_ID,
    getChipDefinitions,
} from '../managers/PartGrowthRules';

const { ccclass } = _decorator;

export type WarehouseCategory =
    | 'all'
    | 'material'
    | 'chip'
    | 'consumable'
    | 'fragment'
    | 'medal';

interface WarehouseItemDefinition {
    id: string;
    name: string;
    category: Exclude<WarehouseCategory, 'all'>;
    glyph: string;
    description: string;
    source: string;
    usage: string;
    accent: Color;
}

interface WarehouseItemEntry {
    definition: WarehouseItemDefinition;
    quantity: number;
}

const CATEGORY_LABELS: Record<Exclude<WarehouseCategory, 'all'>, string> = {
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

const FIXED_ITEMS: WarehouseItemDefinition[] = [
    {
        id: CALIBRATION_CHIP_ID,
        name: '校准芯片',
        category: 'material',
        glyph: '材',
        description: '用于主装甲部件 Lv.1～Lv.5 强化。',
        source: '战斗、竞技、拆解（掉落表待接入）',
        usage: '机库 → 强化',
        accent: new Color(124, 231, 255, 255),
    },
    {
        id: 'repair_part',
        name: '维修零件',
        category: 'consumable',
        glyph: '修',
        description: '战斗内恢复主机甲 15% 最大耐久，每场最多使用 1 次。',
        source: '1-1 首通、补给（待接入）',
        usage: '战前携带',
        accent: new Color(128, 235, 172, 255),
    },
    {
        id: 'ammo_crate',
        name: '弹药箱',
        category: 'consumable',
        glyph: '弹',
        description: '恢复全部武器 30% 弹药。',
        source: '1-2 首通（待接入）',
        usage: '战前携带',
        accent: new Color(255, 206, 105, 255),
    },
    {
        id: 'shield_cell',
        name: '护盾电池',
        category: 'consumable',
        glyph: '盾',
        description: '获得 20% 最大耐久护盾，持续 8 秒。',
        source: '异步竞技（待接入）',
        usage: '战前携带',
        accent: new Color(124, 231, 255, 255),
    },
    {
        id: 'scout_report',
        name: '侦察报告',
        category: 'consumable',
        glyph: '侦',
        description: '战前显示下一关任务、敌人组和关键区域。',
        source: '探索、补给（待接入）',
        usage: '战前使用',
        accent: new Color(155, 180, 198, 255),
    },
    {
        id: 'chapter_medal',
        name: '章节勋章',
        category: 'medal',
        glyph: '章',
        description: '完成章节获得的兑换凭证。',
        source: '章节最终节点（待接入）',
        usage: '兑换高性能部件',
        accent: new Color(255, 206, 105, 255),
    },
];

const CHIP_DEFINITIONS = buildChipItems();
const ITEM_DEFINITIONS = buildItemDefinitionMap();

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
    private detailGlyph: Label | null = null;
    private detailName: Label | null = null;
    private detailCount: Label | null = null;
    private detailCategory: Label | null = null;
    private detailDescription: Label | null = null;
    private detailSource: Label | null = null;
    private detailUsage: Label | null = null;
    private readonly tabButtons = new Map<WarehouseCategory, Node>();
    private readonly itemCards: Array<{
        node: Node;
        glow: Node | null;
        glyph: Label | null;
        name: Label | null;
        count: Label | null;
        category: Label | null;
        itemId: string | null;
    }> = [];
    private itemInventory: Readonly<Record<string, number>> = {};
    private activeCategory: WarehouseCategory = 'all';
    private selectedItemId: string | null = null;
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
        const detail = panel?.getChildByName('DetailPane');
        this.emptyDetailNode = detail?.getChildByName('EmptyDetail') ?? null;
        this.detailSlot = detail?.getChildByName('DetailSlot') ?? null;
        this.detailGlyph = detail
            ?.getChildByName('DetailGlyph')
            ?.getComponent(Label) ?? null;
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

        const grid = panel?.getChildByName('ItemGrid');
        this.itemCards.length = 0;
        for (let index = 1; index <= 20; index += 1) {
            const cardNode = grid?.getChildByName(`ItemCard${index}`) ?? null;
            if (!cardNode) {
                continue;
            }
            const card = {
                node: cardNode,
                glow: cardNode.getChildByName('CardGlow'),
                glyph: cardNode.getChildByName('CardGlyph')?.getComponent(Label)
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
        const visibleItems = this.visibleItems();
        this.selectedItemId = visibleItems[0]?.definition.id ?? null;
        this.renderSummary(wallet);
        this.renderTabs();
        this.renderItems();
        this.renderDetail();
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
            const definition = ITEM_DEFINITIONS.get(itemId)
                ?? dynamicDefinition(itemId);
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
            const leftIndex = ITEM_ORDER.get(left.definition.id) ?? 9999;
            const rightIndex = ITEM_ORDER.get(right.definition.id) ?? 9999;
            return leftIndex - rightIndex
                || left.definition.name.localeCompare(right.definition.name);
        });
        return entries;
    }

    private renderSummary(wallet: ServerWallet): void {
        const calibration = this.itemInventory[CALIBRATION_CHIP_ID] ?? 0;
        let tactical = 0;
        for (const chip of CHIP_DEFINITIONS) {
            tactical += this.itemInventory[chip.id] ?? 0;
        }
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
        const visibleCount = Math.min(items.length, this.itemCards.length);
        this.itemCards.forEach((card, index) => {
            const entry = items[index];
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
            if (card.glyph) {
                card.glyph.string = definition.glyph;
                card.glyph.color = definition.accent;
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
            this.gridCountLabel.string = `共 ${items.length} 项`
                + (items.length > this.itemCards.length
                    ? ` · 当前显示前 ${this.itemCards.length} 项`
                    : '');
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
            if (this.detailGlyph) {
                this.detailGlyph.node.active = false;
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
        if (this.detailGlyph) {
            this.detailGlyph.node.active = true;
            this.detailGlyph.string = definition.glyph;
            this.detailGlyph.color = definition.accent;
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

const ITEM_ORDER = new Map<string, number>();
[...FIXED_ITEMS, ...CHIP_DEFINITIONS].forEach((definition, index) => {
    ITEM_ORDER.set(definition.id, index);
});

function buildItemDefinitionMap(): Map<string, WarehouseItemDefinition> {
    const result = new Map<string, WarehouseItemDefinition>();
    for (const item of FIXED_ITEMS) {
        result.set(item.id, item);
    }
    for (const chip of CHIP_DEFINITIONS) {
        result.set(chip.id, chip);
    }
    return result;
}

function buildChipItems(): WarehouseItemDefinition[] {
    return getChipDefinitions().map((chip) => ({
        id: chip.id,
        name: chip.name,
        category: 'chip' as const,
        glyph: chip.type === 'ATTACK'
            ? '攻'
            : chip.type === 'DEFENSE'
                ? '防'
                : '功',
        description: chipDescription(chip.stat, chip.value),
        source: '战斗、竞技、拆解（掉落表待接入）',
        usage: '机库 → 芯片',
        accent: chip.type === 'ATTACK'
            ? new Color(255, 180, 96, 255)
            : chip.type === 'DEFENSE'
                ? new Color(128, 235, 172, 255)
                : new Color(124, 231, 255, 255),
    }));
}

function chipDescription(stat: string, value: number): string {
    const label = stat === 'firepower'
        ? '火力'
        : stat === 'armor'
            ? '装甲'
            : stat === 'hp'
                ? '耐久'
                : stat === 'energyCapacity'
                    ? '能源上限'
                    : stat === 'energyRegen'
                        ? '回能'
                        : '速度';
    const formatted = stat === 'speed' ? value.toFixed(2) : String(Math.round(value));
    return `嵌入允许的部件芯片槽后，${label} +${formatted}。`;
}

function dynamicDefinition(itemId: string): WarehouseItemDefinition | null {
    if (itemId.startsWith('part_fragment:')) {
        const suffix = itemId.slice('part_fragment:'.length);
        return {
            id: itemId,
            name: `部件碎片 · ${suffix}`,
            category: 'fragment',
            glyph: '片',
            description: '用于解锁对应部件蓝图。',
            source: '关卡首通、重复战斗、竞技宝箱（待接入）',
            usage: '在仓库中解锁部件',
            accent: new Color(255, 206, 105, 255),
        };
    }
    if (itemId.startsWith('unit_data:')) {
        const suffix = itemId.slice('unit_data:'.length);
        return {
            id: itemId,
            name: `兵种数据 · ${suffix}`,
            category: 'material',
            glyph: '材',
            description: '用于提升对应兵种科技等级。',
            source: '关卡首通、重复战斗（待接入）',
            usage: '兵种科技升级',
            accent: new Color(124, 231, 255, 255),
        };
    }
    return null;
}

function formatAmount(value: number): string {
    return Math.round(value)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
