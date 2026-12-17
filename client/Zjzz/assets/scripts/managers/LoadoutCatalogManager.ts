import {
    ArmorBaseStats,
    ArmorEquipmentDefinition,
    EquipmentQuality,
    EquipmentTier,
    LoadoutEquipmentCatalogJson,
    LoadoutWeaponDefinition,
    WeaponBaseStats,
} from '../models/LoadoutModel';
import {
    isEquipmentQuality,
    isEquipmentTier,
} from './LoadoutRules';

const MOVEMENT_TYPES = new Set([
    'TRACKED',
    'WHEELED',
    'FLYING',
    'BIPED',
]);
const MOUNT_MODES = new Set(['ROTATING', 'FIXED_EIGHT_DIR']);
const MOUNT_CAPACITIES = new Set(['LIGHT', 'STANDARD', 'HEAVY']);
const WEAPON_KINDS = new Set([
    'BULLET',
    'SHELL',
    'MISSILE',
    'LASER',
    'ENERGY',
    'FLAME',
]);

export class LoadoutCatalogManager {
    private readonly armors = new Map<string, ArmorEquipmentDefinition>();
    private readonly weapons = new Map<string, LoadoutWeaponDefinition>();
    private loadedVersion = '';

    get version(): string {
        return this.loadedVersion;
    }

    get allArmors(): readonly ArmorEquipmentDefinition[] {
        return [...this.armors.values()];
    }

    get allWeapons(): readonly LoadoutWeaponDefinition[] {
        return [...this.weapons.values()];
    }

    load(value: unknown): void {
        const catalog = validateCatalog(value);
        const nextArmors = new Map<string, ArmorEquipmentDefinition>();
        const nextWeapons = new Map<string, LoadoutWeaponDefinition>();
        for (const armor of catalog.armors) {
            if (nextArmors.has(armor.id) || nextWeapons.has(armor.id)) {
                throw new Error(`装备 ID 重复：${armor.id}`);
            }
            nextArmors.set(armor.id, armor);
        }
        for (const weapon of catalog.weapons) {
            if (nextArmors.has(weapon.id) || nextWeapons.has(weapon.id)) {
                throw new Error(`装备 ID 重复：${weapon.id}`);
            }
            nextWeapons.set(weapon.id, weapon);
        }
        this.armors.clear();
        nextArmors.forEach((armor, id) => this.armors.set(id, armor));
        this.weapons.clear();
        nextWeapons.forEach((weapon, id) => this.weapons.set(id, weapon));
        this.loadedVersion = catalog.version;
    }

    findArmor(armorId: string | null | undefined): ArmorEquipmentDefinition | null {
        return armorId ? this.armors.get(armorId) ?? null : null;
    }

    findWeapon(
        weaponId: string | null | undefined,
    ): LoadoutWeaponDefinition | null {
        return weaponId ? this.weapons.get(weaponId) ?? null : null;
    }
}

function validateCatalog(value: unknown): LoadoutEquipmentCatalogJson {
    if (!value || typeof value !== 'object') {
        throw new Error('装备目录必须是 JSON 对象');
    }
    const raw = value as Partial<LoadoutEquipmentCatalogJson>;
    if (typeof raw.version !== 'string' || raw.version.trim() === '') {
        throw new Error('装备目录缺少 version');
    }
    if (!Array.isArray(raw.armors) || raw.armors.length === 0) {
        throw new Error('装备目录 armors 不能为空');
    }
    if (!Array.isArray(raw.weapons) || raw.weapons.length === 0) {
        throw new Error('装备目录 weapons 不能为空');
    }
    const armors = raw.armors.map((armor, index) =>
        validateArmor(armor, `armors[${index}]`),
    );
    const weapons = raw.weapons.map((weapon, index) =>
        validateWeapon(weapon, `weapons[${index}]`),
    );
    return {
        version: raw.version,
        armors,
        weapons,
    };
}

function validateArmor(
    raw: ArmorEquipmentDefinition,
    path: string,
): ArmorEquipmentDefinition {
    if (!raw || typeof raw !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requireText(raw.id, `${path}.id`);
    requireText(raw.name, `${path}.name`);
    if (raw.kind !== 'ARMOR') {
        throw new Error(`${path}.kind 必须是 ARMOR`);
    }
    requireQuality(raw.quality, `${path}.quality`);
    requireTier(raw.tier, `${path}.tier`);
    if (!MOVEMENT_TYPES.has(raw.movementType)) {
        throw new Error(`${path}.movementType 无效`);
    }
    if (!MOUNT_MODES.has(raw.weaponMountMode)) {
        throw new Error(`${path}.weaponMountMode 无效`);
    }
    if (!MOUNT_CAPACITIES.has(raw.mountCapacity)) {
        throw new Error(`${path}.mountCapacity 无效`);
    }
    validateArmorBase(raw.base, `${path}.base`);
    return {
        id: raw.id,
        kind: 'ARMOR',
        name: raw.name,
        quality: raw.quality,
        tier: raw.tier,
        movementType: raw.movementType,
        weaponMountMode: raw.weaponMountMode,
        mountCapacity: raw.mountCapacity,
        base: {
            maxHp: raw.base.maxHp,
            armorRating: raw.base.armorRating,
            moveSpeed: raw.base.moveSpeed,
            energyCapacity: raw.base.energyCapacity,
            energyRegen: raw.base.energyRegen,
        },
    };
}

function validateWeapon(
    raw: LoadoutWeaponDefinition,
    path: string,
): LoadoutWeaponDefinition {
    if (!raw || typeof raw !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requireText(raw.id, `${path}.id`);
    requireText(raw.name, `${path}.name`);
    if (raw.kind !== 'WEAPON') {
        throw new Error(`${path}.kind 必须是 WEAPON`);
    }
    requireQuality(raw.quality, `${path}.quality`);
    requireTier(raw.tier, `${path}.tier`);
    if (!WEAPON_KINDS.has(raw.weaponKind)) {
        throw new Error(`${path}.weaponKind 无效`);
    }
    if (!MOUNT_CAPACITIES.has(raw.requiredMount)) {
        throw new Error(`${path}.requiredMount 无效`);
    }
    validateWeaponBase(raw.base, `${path}.base`);
    return {
        id: raw.id,
        kind: 'WEAPON',
        name: raw.name,
        quality: raw.quality,
        tier: raw.tier,
        weaponKind: raw.weaponKind,
        requiredMount: raw.requiredMount,
        base: {
            damage: raw.base.damage,
            attackInterval: raw.base.attackInterval,
            attackRange: raw.base.attackRange,
            penetration: raw.base.penetration,
            energyCostPerShot: raw.base.energyCostPerShot,
            projectileSpeed: raw.base.projectileSpeed,
            projectileRadius: raw.base.projectileRadius,
        },
    };
}

function validateArmorBase(value: ArmorBaseStats, path: string): void {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requirePositive(value.maxHp, `${path}.maxHp`);
    requireNonNegative(value.armorRating, `${path}.armorRating`);
    requirePositive(value.moveSpeed, `${path}.moveSpeed`);
    requirePositive(value.energyCapacity, `${path}.energyCapacity`);
    requireNonNegative(value.energyRegen, `${path}.energyRegen`);
}

function validateWeaponBase(value: WeaponBaseStats, path: string): void {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requirePositive(value.damage, `${path}.damage`);
    requirePositive(value.attackInterval, `${path}.attackInterval`);
    requirePositive(value.attackRange, `${path}.attackRange`);
    requireNonNegative(value.penetration, `${path}.penetration`);
    requirePositive(value.energyCostPerShot, `${path}.energyCostPerShot`);
    requirePositive(value.projectileSpeed, `${path}.projectileSpeed`);
    requirePositive(value.projectileRadius, `${path}.projectileRadius`);
}

function requireText(value: unknown, path: string): asserts value is string {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`${path} 不能为空`);
    }
}

function requireQuality(
    value: unknown,
    path: string,
): asserts value is EquipmentQuality {
    if (!isEquipmentQuality(value)) {
        throw new Error(`${path} 无效`);
    }
}

function requireTier(
    value: unknown,
    path: string,
): asserts value is EquipmentTier {
    if (!isEquipmentTier(value)) {
        throw new Error(`${path} 无效`);
    }
}

function requirePositive(value: unknown, path: string): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new Error(`${path} 必须是正数`);
    }
}

function requireNonNegative(value: unknown, path: string): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new Error(`${path} 必须是非负数`);
    }
}
