export type PartCategory = 'CORE' | 'UPPER' | 'LOWER' | 'WEAPON' | 'AUX';
export type WeaponSlot = 'PRIMARY' | 'SECONDARY';
export type PartQuality =
    | 'STANDARD'
    | 'IMPROVED'
    | 'REFINED'
    | 'ADVANCED'
    | 'PROTOTYPE';
export type PartTier = 'I' | 'II' | 'III';

/** 与 parts.p0.json 一一对应的静态部件定义。 */
export interface PartDefinitionJson {
    id: string;
    category: PartCategory;
    name: string;
    quality: PartQuality;
    tier: PartTier;
    interfaceLevel: number;
    mass: number;
    hp: number;
    armor: number;
    carryCapacity?: number;
    speed?: number;
    firepower?: number;
    energyCapacity?: number;
    energyRegen?: number;
    energyDemand?: number;
    heatRate?: number;
    weaponType?: WeaponSlot;
    tags: string[];
}

export interface PartCatalogJson {
    version: string;
    parts: PartDefinitionJson[];
}

/**
 * 客户端部件实体。
 * 只保存静态定义并做不可变访问，不负责搜索、合法性判断或界面表现。
 */
export class PartModel {
    readonly id: string;
    readonly category: PartCategory;
    readonly name: string;
    readonly quality: PartQuality;
    readonly tier: PartTier;
    readonly interfaceLevel: number;
    readonly mass: number;
    readonly hp: number;
    readonly armor: number;
    readonly carryCapacity: number;
    readonly speed: number;
    readonly firepower: number;
    readonly energyCapacity: number;
    readonly energyRegen: number;
    readonly energyDemand: number;
    readonly heatRate: number;
    readonly weaponType: WeaponSlot | null;
    readonly tags: readonly string[];

    constructor(definition: PartDefinitionJson) {
        this.id = definition.id;
        this.category = definition.category;
        this.name = definition.name;
        this.quality = definition.quality;
        this.tier = definition.tier;
        this.interfaceLevel = definition.interfaceLevel;
        this.mass = definition.mass;
        this.hp = definition.hp;
        this.armor = definition.armor;
        this.carryCapacity = definition.carryCapacity ?? 0;
        this.speed = definition.speed ?? 0;
        this.firepower = definition.firepower ?? 0;
        this.energyCapacity = definition.energyCapacity ?? 0;
        this.energyRegen = definition.energyRegen ?? 0;
        this.energyDemand = definition.energyDemand ?? 0;
        this.heatRate = definition.heatRate ?? 0;
        this.weaponType = definition.weaponType ?? null;
        this.tags = [...definition.tags];
    }
}
