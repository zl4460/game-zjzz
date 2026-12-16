export type ItemCategory =
    | 'material'
    | 'chip'
    | 'consumable'
    | 'fragment'
    | 'medal';

export interface ItemDefinitionJson {
    id: string;
    name: string;
    category: ItemCategory;
    icon: string;
    description: string;
    source: string;
    usage: string;
    starterQuantity?: number;
}

export interface ItemCatalogJson {
    version: string;
    items: ItemDefinitionJson[];
}

/** 与 items.p0.json 一一对应的静态物品定义。 */
export class ItemModel {
    readonly id: string;
    readonly name: string;
    readonly category: ItemCategory;
    readonly icon: string;
    readonly description: string;
    readonly source: string;
    readonly usage: string;
    readonly starterQuantity: number;

    constructor(definition: ItemDefinitionJson) {
        this.id = definition.id;
        this.name = definition.name;
        this.category = definition.category;
        this.icon = definition.icon;
        this.description = definition.description;
        this.source = definition.source;
        this.usage = definition.usage;
        this.starterQuantity = definition.starterQuantity ?? 0;
    }
}
