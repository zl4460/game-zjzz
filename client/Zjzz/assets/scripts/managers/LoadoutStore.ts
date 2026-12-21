import type { KeyValueStorage } from './BlueprintStore';
import { LoadoutCatalogManager } from './LoadoutCatalogManager';
import {
    getLoadoutChipDefinition,
    getLoadoutChipDefinitions,
} from './LoadoutRules';
import { LoadoutProfileData } from '../models/LoadoutProfileModel';

const DEFAULT_KEY = 'zjzz.loadout.v2';

export class LoadoutStore {
    constructor(
        private readonly storage: KeyValueStorage,
        private readonly key = DEFAULT_KEY,
    ) {}

    load(catalog: LoadoutCatalogManager): LoadoutProfileData {
        const fallback = createDefaultLoadoutProfile(catalog);
        const raw = this.storage.getItem(this.key);
        if (!raw) {
            return fallback;
        }
        try {
            const saved = JSON.parse(raw) as Partial<LoadoutProfileData>;
            const armor = catalog.findArmor(saved.armorId);
            const weapon = catalog.findWeapon(saved.weaponId);
            const profile: LoadoutProfileData = {
                armorId: armor?.id ?? fallback.armorId,
                weaponId: weapon?.id ?? fallback.weaponId,
                slotLevels: {
                    armor: normalizeLevel(saved.slotLevels?.armor),
                    weapon: normalizeLevel(saved.slotLevels?.weapon),
                },
                itemSockets: {},
                wallet: {
                    metal: nonNegative(saved.wallet?.metal, fallback.wallet.metal),
                    crystal: nonNegative(
                        saved.wallet?.crystal,
                        fallback.wallet.crystal,
                    ),
                },
                calibrationChips: nonNegativeInt(
                    saved.calibrationChips,
                    fallback.calibrationChips,
                ),
                chipInventory: { ...fallback.chipInventory },
                unlockedItemIds: validUnlockedItems(
                    saved.unlockedItemIds,
                    catalog,
                    fallback.unlockedItemIds,
                ),
                equipmentLockReasons: stringRecord(
                    saved.equipmentLockReasons,
                    fallback.equipmentLockReasons,
                ),
                blueprint: validBlueprintMeta(saved.blueprint),
            };
            if (saved.chipInventory && typeof saved.chipInventory === 'object') {
                for (const chipId of Object.keys(saved.chipInventory)) {
                    const chip = getLoadoutChipDefinition(chipId);
                    if (chip) {
                        profile.chipInventory[chipId] = nonNegativeInt(
                            saved.chipInventory[chipId],
                            0,
                        );
                    }
                }
            }
            if (saved.itemSockets && typeof saved.itemSockets === 'object') {
                for (const itemId of Object.keys(saved.itemSockets)) {
                    const armorItem = catalog.findArmor(itemId);
                    const weaponItem = catalog.findWeapon(itemId);
                    if (!armorItem && !weaponItem) {
                        continue;
                    }
                    const rawSockets = saved.itemSockets[itemId];
                    if (!Array.isArray(rawSockets)) {
                        continue;
                    }
                    const slot = armorItem ? 'armor' : 'weapon';
                    profile.itemSockets[itemId] = [
                        validChip(rawSockets[0], slot),
                        validChip(rawSockets[1], slot),
                    ];
                }
            }
            return profile;
        } catch {
            return fallback;
        }
    }

    save(profile: LoadoutProfileData): void {
        this.storage.setItem(this.key, JSON.stringify(profile));
    }
}

export function createDefaultLoadoutProfile(
    catalog: LoadoutCatalogManager,
): LoadoutProfileData {
    const armor = catalog.allArmors[0];
    const weapon = catalog.allWeapons[0];
    if (!armor || !weapon) {
        throw new Error('两槽位装备目录缺少可用的装甲或武器');
    }
    const chipInventory: Record<string, number> = {};
    for (const chip of getLoadoutChipDefinitions()) {
        if (chip.quality === 'STANDARD') {
            chipInventory[chip.id] = 2;
        }
    }
    const unlockedItemIds = ['armor-track-test', 'weapon-cannon-test']
        .filter((itemId) => (
            Boolean(catalog.findArmor(itemId))
            || Boolean(catalog.findWeapon(itemId))
        ));
    const equipmentLockReasons: Record<string, string> = {};
    for (const item of [...catalog.allArmors, ...catalog.allWeapons]) {
        if (unlockedItemIds.indexOf(item.id) >= 0) {
            continue;
        }
        equipmentLockReasons[item.id]
            = fallbackUnlockReason(item.id);
    }
    return {
        armorId: armor.id,
        weaponId: weapon.id,
        slotLevels: {
            armor: 1,
            weapon: 1,
        },
        itemSockets: {
            [armor.id]: [null, null],
            [weapon.id]: [null, null],
        },
        wallet: {
            metal: 600,
            crystal: 20,
        },
        calibrationChips: 30,
        chipInventory,
        unlockedItemIds,
        equipmentLockReasons,
        blueprint: null,
    };
}

function validUnlockedItems(
    value: unknown,
    catalog: LoadoutCatalogManager,
    fallback: readonly string[],
): string[] {
    if (!Array.isArray(value)) {
        return [...fallback];
    }
    const result: string[] = [];
    for (const itemId of value) {
        if (
            typeof itemId === 'string'
            && (
                catalog.findArmor(itemId)
                || catalog.findWeapon(itemId)
            )
            && result.indexOf(itemId) < 0
        ) {
            result.push(itemId);
        }
    }
    return result;
}

function stringRecord(
    value: unknown,
    fallback: Record<string, string>,
): Record<string, string> {
    if (!value || typeof value !== 'object') {
        return { ...fallback };
    }
    const result: Record<string, string> = {};
    for (const key of Object.keys(value)) {
        const entry = (value as Record<string, unknown>)[key];
        if (typeof entry === 'string' && entry.trim() !== '') {
            result[key] = entry;
        }
    }
    return result;
}

function fallbackUnlockReason(itemId: string): string {
    if (
        itemId === 'armor-wheel-dart'
        || itemId === 'weapon-autocannon-vulcan'
        || itemId === 'weapon-flame-bellows'
        || itemId === 'armor-track-badger'
    ) {
        return '通关 1-1 公路检查站解锁';
    }
    if (
        itemId === 'armor-hover-kite'
        || itemId === 'weapon-missile-swarm'
        || itemId === 'weapon-laser-helix'
        || itemId === 'weapon-cannon-rail'
    ) {
        return '通关 1-2 废土中继站解锁';
    }
    return '通关 1-3 物资回收解锁';
}

function validChip(
    chipId: unknown,
    slot: 'armor' | 'weapon',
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

function nonNegative(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : fallback;
}

function nonNegativeInt(value: unknown, fallback: number): number {
    return Number.isInteger(value) && (value as number) >= 0
        ? value as number
        : fallback;
}

function validBlueprintMeta(
    value: unknown,
): LoadoutProfileData['blueprint'] {
    if (!value || typeof value !== 'object') {
        return null;
    }
    const raw = value as Partial<NonNullable<LoadoutProfileData['blueprint']>>;
    if (
        typeof raw.id !== 'number'
        || !Number.isInteger(raw.id)
        || raw.id <= 0
        || typeof raw.version !== 'number'
        || !Number.isInteger(raw.version)
        || raw.version < 0
        || typeof raw.name !== 'string'
        || raw.name.trim() === ''
        || typeof raw.configVersion !== 'string'
        || raw.configVersion.trim() === ''
    ) {
        return null;
    }
    return {
        id: raw.id,
        name: raw.name,
        version: raw.version,
        configVersion: raw.configVersion,
    };
}
