import { LoadoutCatalogManager } from '../managers/LoadoutCatalogManager';
import { getLoadoutChipDefinition } from '../managers/LoadoutRules';
import {
    EquipmentSlot,
    LoadoutEffectiveStats,
} from './LoadoutModel';
import {
    LoadoutProfileData,
} from './LoadoutProfileModel';

export interface ServerLoadoutSelection {
    armorId?: string | null;
    weaponId?: string | null;
}

export interface ServerLoadoutGrowth {
    slotLevels?: Record<string, number>;
    itemSockets?: Record<string, Array<string | null>>;
}

export interface ServerLoadoutBlueprint {
    id: number;
    name: string;
    configVersion: string;
    version: number;
    selection: ServerLoadoutSelection;
    growth: ServerLoadoutGrowth;
    stats: LoadoutEffectiveStats;
    updatedAt: string;
}

export interface ServerLoadoutState {
    id: number;
    nickname: string;
    configVersion: string;
    wallet: {
        metal: number;
        crystal: number;
        version: number;
    };
    calibrationChips: number;
    chipInventory: Record<string, number>;
    unlockedItemIds?: string[];
    equipmentLockReasons?: Record<string, string>;
    blueprint: ServerLoadoutBlueprint;
    message?: string;
}

export function loadoutProfileFromServer(
    state: ServerLoadoutState,
    catalog: LoadoutCatalogManager,
): LoadoutProfileData {
    if (state.configVersion !== catalog.version) {
        throw new Error(
            `两槽位配置版本不一致：客户端 ${catalog.version}，`
                + `服务端 ${state.configVersion}`,
        );
    }
    const blueprint = state.blueprint;
    if (!blueprint) {
        throw new Error('服务端未返回两槽位蓝图');
    }
    const armor = catalog.findArmor(blueprint.selection?.armorId);
    const weapon = catalog.findWeapon(blueprint.selection?.weaponId);
    if (!armor || !weapon) {
        throw new Error('服务端蓝图包含当前客户端无法识别的装甲或武器');
    }
    const itemSockets: Record<string, [string | null, string | null]> = {};
    const rawSockets = blueprint.growth?.itemSockets ?? {};
    for (const itemId of Object.keys(rawSockets)) {
        const slot: EquipmentSlot | null = catalog.findArmor(itemId)
            ? 'armor'
            : catalog.findWeapon(itemId)
                ? 'weapon'
                : null;
        if (!slot) {
            continue;
        }
        const sockets = rawSockets[itemId];
        if (!Array.isArray(sockets)) {
            continue;
        }
        itemSockets[itemId] = [
            validServerChip(sockets[0], slot),
            validServerChip(sockets[1], slot),
        ];
    }
    const chipInventory: Record<string, number> = {};
    for (const chipId of Object.keys(state.chipInventory ?? {})) {
        const chip = getLoadoutChipDefinition(chipId);
        if (!chip) {
            continue;
        }
        chipInventory[chipId] = nonNegativeInteger(
            state.chipInventory[chipId],
            0,
        );
    }
    const allItemIds = [
        ...catalog.allArmors.map((item) => item.id),
        ...catalog.allWeapons.map((item) => item.id),
    ];
    const unlockedItemIds = Array.isArray(state.unlockedItemIds)
        ? state.unlockedItemIds.filter(
            (itemId) => allItemIds.indexOf(itemId) >= 0,
        )
        : allItemIds;
    const equipmentLockReasons: Record<string, string> = {};
    for (const itemId of Object.keys(state.equipmentLockReasons ?? {})) {
        const reason = state.equipmentLockReasons?.[itemId];
        if (allItemIds.indexOf(itemId) >= 0 && typeof reason === 'string') {
            equipmentLockReasons[itemId] = reason;
        }
    }
    return {
        armorId: armor.id,
        weaponId: weapon.id,
        slotLevels: {
            armor: normalizeLevel(blueprint.growth?.slotLevels?.armor),
            weapon: normalizeLevel(blueprint.growth?.slotLevels?.weapon),
        },
        itemSockets,
        wallet: {
            metal: nonNegativeNumber(state.wallet?.metal, 0),
            crystal: nonNegativeNumber(state.wallet?.crystal, 0),
        },
        calibrationChips: nonNegativeInteger(state.calibrationChips, 0),
        chipInventory,
        unlockedItemIds,
        equipmentLockReasons,
        blueprint: {
            id: blueprint.id,
            name: blueprint.name,
            version: blueprint.version,
            configVersion: blueprint.configVersion,
        },
    };
}

function validServerChip(
    chipId: unknown,
    slot: EquipmentSlot,
): string | null {
    if (typeof chipId !== 'string') {
        return null;
    }
    const chip = getLoadoutChipDefinition(chipId);
    return chip && chip.slot === slot ? chip.id : null;
}

function normalizeLevel(value: unknown): number {
    return Number.isInteger(value)
        ? Math.max(1, Math.min(9999, value as number))
        : 1;
}

function nonNegativeNumber(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : fallback;
}

function nonNegativeInteger(value: unknown, fallback: number): number {
    return Number.isInteger(value) && (value as number) >= 0
        ? value as number
        : fallback;
}
