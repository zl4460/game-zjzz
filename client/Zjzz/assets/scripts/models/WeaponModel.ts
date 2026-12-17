export type WeaponKind =
    | 'BULLET'
    | 'SHELL'
    | 'MISSILE'
    | 'LASER'
    | 'ENERGY'
    | 'FLAME';
export type WeaponMountSlot = 'primaryWeapon' | 'secondaryWeapon';

export interface WeaponVisualStyle {
    readonly projectileWidth: number;
    readonly projectileHeight: number;
    readonly playerColor: readonly [number, number, number, number];
    readonly enemyColor: readonly [number, number, number, number];
    readonly muzzleScale: number;
    readonly hitScale: number;
    readonly deathScale: number;
}

/**
 * 武器静态定义。弹速、伤害倍率和特效全部集中到 WeaponCatalog。
 */
export interface WeaponDefinition {
    readonly id: string;
    readonly label: string;
    readonly kind: WeaponKind;
    readonly attackRange: number;
    readonly attackInterval: number;
    readonly damageScale: number;
    readonly projectileSpeed: number;
    readonly projectileMaxSpeed: number;
    readonly projectileAcceleration: number;
    readonly projectileRadius: number;
    readonly maxAge: number;
    readonly homingTurnRate: number;
    readonly launchArcDuration?: number;
    readonly launchArcHeight?: number;
    readonly launchForwardDistance?: number;
    readonly trailInterval?: number;
    readonly soundPath: string;
    readonly soundVolume: number;
    readonly visual: WeaponVisualStyle;
}

/**
 * 单位实例上的一把武器。每把武器独立冷却，因此实体可以同时持有多种武器。
 */
export class UnitWeaponModel {
    cooldown: number;

    constructor(
        readonly definition: WeaponDefinition,
        initialCooldown = 0,
        readonly mountSlot: WeaponMountSlot | null = null,
    ) {
        this.cooldown = initialCooldown;
    }

    tick(deltaSeconds: number): void {
        this.cooldown = Math.max(0, this.cooldown - deltaSeconds);
    }

    get ready(): boolean {
        return this.cooldown <= 0;
    }

    fire(cooldownScale = 1): void {
        this.cooldown = this.definition.attackInterval
            * Math.max(0.1, cooldownScale);
    }
}
