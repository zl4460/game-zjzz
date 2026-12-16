import {
    ItemCatalogJson,
    ItemCategory,
    ItemModel,
} from '../models/ItemModel';

const VALID_CATEGORIES = new Set<ItemCategory>([
    'material',
    'chip',
    'consumable',
    'fragment',
    'medal',
]);

/**
 * 物品定义目录管理器。
 * 物品是否出现仍由玩家库存决定，这里只负责静态定义和顺序。
 */
export class ItemCatalogManager {
    private readonly items = new Map<string, ItemModel>();
    private loadedVersion = '';

    get version(): string {
        return this.loadedVersion;
    }

    get all(): readonly ItemModel[] {
        return [...this.items.values()];
    }

    load(value: unknown): void {
        if (!value || typeof value !== 'object') {
            throw new Error('物品目录必须是 JSON 对象');
        }
        const catalog = value as Partial<ItemCatalogJson>;
        if (typeof catalog.version !== 'string' || catalog.version.trim() === '') {
            throw new Error('物品目录缺少 version');
        }
        if (!Array.isArray(catalog.items) || catalog.items.length === 0) {
            throw new Error('物品目录 items 不能为空');
        }

        const next = new Map<string, ItemModel>();
        for (let index = 0; index < catalog.items.length; index += 1) {
            const raw = catalog.items[index];
            const path = `items[${index}]`;
            if (!raw || typeof raw !== 'object') {
                throw new Error(`${path} 必须是对象`);
            }
            for (const field of [
                'id',
                'name',
                'glyph',
                'description',
                'source',
                'usage',
                'accent',
            ] as const) {
                if (typeof raw[field] !== 'string' || raw[field].trim() === '') {
                    throw new Error(`${path}.${field} 不能为空`);
                }
            }
            if (!VALID_CATEGORIES.has(raw.category as ItemCategory)) {
                throw new Error(`${path}.category 无效`);
            }
            if (
                raw.starterQuantity !== undefined
                && (
                    !Number.isInteger(raw.starterQuantity)
                    || raw.starterQuantity < 0
                )
            ) {
                throw new Error(`${path}.starterQuantity 必须是非负整数`);
            }
            if (next.has(raw.id)) {
                throw new Error(`物品 ID 重复：${raw.id}`);
            }
            next.set(raw.id, new ItemModel(raw));
        }

        this.items.clear();
        next.forEach((item, id) => this.items.set(id, item));
        this.loadedVersion = catalog.version;
    }

    get(itemId: string): ItemModel | null {
        return this.items.get(itemId) ?? null;
    }

    byCategory(category: ItemCategory): ItemModel[] {
        return this.all.filter((item) => item.category === category);
    }
}
