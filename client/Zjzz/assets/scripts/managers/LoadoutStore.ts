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
        blueprint: null,
    };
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
