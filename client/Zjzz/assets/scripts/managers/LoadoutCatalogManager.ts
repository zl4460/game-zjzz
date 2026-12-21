import {
    ArmorBaseStats,
    ArmorEquipmentDefinition,
    ArmorVisualDefinition,
    EquipmentQuality,
    EquipmentTier,
    LoadoutDirection,
    LoadoutEquipmentCatalogJson,
    LoadoutVisualPoint,
    LoadoutWeaponDefinition,
    LoadoutWeaponVisualDefinition,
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
const WEAPON_RENDER_MODES = new Set(['ROTATING', 'EIGHT_DIR']);
const MOUNT_CAPACITIES = new Set(['LIGHT', 'STANDARD', 'HEAVY']);
const WEAPON_KINDS = new Set([
    'BULLET',
    'SHELL',
    'MISSILE',
    'LASER',
    'ENERGY',
    'FLAME',
]);
const DIRECTION_ORDER: readonly LoadoutDirection[] = Object.freeze([
    'S',
    'SE',
    'E',
    'NE',
    'N',
    'NW',
    'W',
    'SW',
]);
const ASSET_STATES = new Set(['PLANNED', 'READY']);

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
    const visual = validateArmorVisual(raw.visual, `${path}.visual`);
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
        visual,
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
    const visual = validateWeaponVisual(raw.visual, `${path}.visual`);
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
        visual,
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

function validateArmorVisual(
    value: ArmorVisualDefinition,
    path: string,
): ArmorVisualDefinition {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requireAssetState(value.assetState, `${path}.assetState`);
    requireText(value.displaySouth, `${path}.displaySouth`);
    requireText(value.eightDirectionAtlas, `${path}.eightDirectionAtlas`);
    if (
        !Array.isArray(value.directionOrder)
        || value.directionOrder.length !== DIRECTION_ORDER.length
        || value.directionOrder.some(
            (direction, index) => direction !== DIRECTION_ORDER[index],
        )
    ) {
        throw new Error(`${path}.directionOrder 必须为固定八方向顺序`);
    }
    if (!value.directionFrames || typeof value.directionFrames !== 'object') {
        throw new Error(`${path}.directionFrames 必须是对象`);
    }
    for (const direction of DIRECTION_ORDER) {
        requireText(
            value.directionFrames[direction],
            `${path}.directionFrames.${direction}`,
        );
    }
    requirePositiveInteger(value.frameWidth, `${path}.frameWidth`);
    requirePositiveInteger(value.frameHeight, `${path}.frameHeight`);
    validateNormalizedPoint(value.bodyPivot, `${path}.bodyPivot`);
    validateNormalizedPoint(value.turretPivot, `${path}.turretPivot`);
    requirePositive(value.footprintRadius, `${path}.footprintRadius`);
    return {
        assetState: value.assetState,
        displaySouth: value.displaySouth,
        eightDirectionAtlas: value.eightDirectionAtlas,
        directionFrames: {
            S: value.directionFrames.S,
            SE: value.directionFrames.SE,
            E: value.directionFrames.E,
            NE: value.directionFrames.NE,
            N: value.directionFrames.N,
            NW: value.directionFrames.NW,
            W: value.directionFrames.W,
            SW: value.directionFrames.SW,
        },
        directionOrder: [...DIRECTION_ORDER],
        frameWidth: value.frameWidth,
        frameHeight: value.frameHeight,
        bodyPivot: { ...value.bodyPivot },
        turretPivot: { ...value.turretPivot },
        footprintRadius: value.footprintRadius,
    };
}

function validateWeaponVisual(
    value: LoadoutWeaponVisualDefinition,
    path: string,
): LoadoutWeaponVisualDefinition {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    requireAssetState(value.assetState, `${path}.assetState`);
    requireText(value.southSprite, `${path}.southSprite`);
    requirePositiveInteger(value.frameSize, `${path}.frameSize`);
    validateNormalizedPoint(value.pivot, `${path}.pivot`);
    validatePoint(value.muzzleOffset, `${path}.muzzleOffset`);
    requirePositive(value.displayScale, `${path}.displayScale`);
    const renderMode = value.renderMode ?? 'ROTATING';
    if (!WEAPON_RENDER_MODES.has(renderMode)) {
        throw new Error(`${path}.renderMode 无效`);
    }
    let eightDirectionAtlas: string | null = null;
    let directionFrames: Readonly<
        Record<LoadoutDirection, string>
    > | null = null;
    let directionOrder: readonly LoadoutDirection[] | null = null;
    let directionMuzzleOffsets: Readonly<
        Record<LoadoutDirection, LoadoutVisualPoint>
    > | null = null;
    if (renderMode === 'EIGHT_DIR') {
        requireText(
            value.eightDirectionAtlas,
            `${path}.eightDirectionAtlas`,
        );
        directionFrames = validateDirectionFrames(
            value.directionFrames,
            `${path}.directionFrames`,
        );
        if (
            !Array.isArray(value.directionOrder)
            || value.directionOrder.length !== DIRECTION_ORDER.length
            || value.directionOrder.some(
                (direction, index) => direction !== DIRECTION_ORDER[index],
            )
        ) {
            throw new Error(`${path}.directionOrder 必须为固定八方向顺序`);
        }
        directionOrder = [...DIRECTION_ORDER];
        directionMuzzleOffsets = validateDirectionMuzzleOffsets(
            value.directionMuzzleOffsets,
            `${path}.directionMuzzleOffsets`,
        );
        eightDirectionAtlas = value.eightDirectionAtlas;
    }
    return {
        assetState: value.assetState,
        renderMode,
        southSprite: value.southSprite,
        eightDirectionAtlas,
        directionFrames,
        directionOrder,
        directionMuzzleOffsets,
        frameSize: value.frameSize,
        pivot: { ...value.pivot },
        muzzleOffset: { ...value.muzzleOffset },
        displayScale: value.displayScale,
    };
}

function validateDirectionFrames(
    value: Readonly<Record<LoadoutDirection, string>> | null,
    path: string,
): Readonly<Record<LoadoutDirection, string>> {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    for (const direction of DIRECTION_ORDER) {
        requireText(value[direction], `${path}.${direction}`);
    }
    return {
        S: value.S,
        SE: value.SE,
        E: value.E,
        NE: value.NE,
        N: value.N,
        NW: value.NW,
        W: value.W,
        SW: value.SW,
    };
}

function validateDirectionMuzzleOffsets(
    value: Readonly<
        Record<LoadoutDirection, LoadoutVisualPoint>
    > | null,
    path: string,
): Readonly<Record<LoadoutDirection, LoadoutVisualPoint>> {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    for (const direction of DIRECTION_ORDER) {
        validatePoint(value[direction], `${path}.${direction}`);
    }
    return {
        S: { ...value.S },
        SE: { ...value.SE },
        E: { ...value.E },
        NE: { ...value.NE },
        N: { ...value.N },
        NW: { ...value.NW },
        W: { ...value.W },
        SW: { ...value.SW },
    };
}

function requireAssetState(value: unknown, path: string): void {
    if (typeof value !== 'string' || !ASSET_STATES.has(value)) {
        throw new Error(`${path} 必须是 PLANNED 或 READY`);
    }
}

function validateNormalizedPoint(
    value: LoadoutVisualPoint,
    path: string,
): void {
    validatePoint(value, path);
    if (
        value.x < 0
        || value.x > 1
        || value.y < 0
        || value.y > 1
    ) {
        throw new Error(`${path} 必须是 0..1 的归一化坐标`);
    }
}

function validatePoint(value: LoadoutVisualPoint, path: string): void {
    if (!value || typeof value !== 'object') {
        throw new Error(`${path} 必须是对象`);
    }
    if (
        typeof value.x !== 'number'
        || !Number.isFinite(value.x)
        || typeof value.y !== 'number'
        || !Number.isFinite(value.y)
    ) {
        throw new Error(`${path} 必须是有限坐标`);
    }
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

function requirePositiveInteger(value: unknown, path: string): void {
    if (!Number.isInteger(value) || (value as number) <= 0) {
        throw new Error(`${path} 必须是正整数`);
    }
}
