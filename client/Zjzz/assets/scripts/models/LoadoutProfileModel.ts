import { EquipmentSlot, LoadoutGrowthSnapshot } from './LoadoutModel';

export interface LoadoutProfileData {
    armorId: string;
    weaponId: string;
    slotLevels: {
        armor: number;
        weapon: number;
    };
    itemSockets: Record<string, [string | null, string | null]>;
    wallet: {
        metal: number;
        crystal: number;
    };
    calibrationChips: number;
    chipInventory: Record<string, number>;
}

export function cloneLoadoutProfile(
    profile: LoadoutProfileData,
): LoadoutProfileData {
    const itemSockets: Record<string, [string | null, string | null]> = {};
    for (const itemId of Object.keys(profile.itemSockets)) {
        const sockets = profile.itemSockets[itemId];
        itemSockets[itemId] = [sockets[0] ?? null, sockets[1] ?? null];
    }
    return {
        armorId: profile.armorId,
        weaponId: profile.weaponId,
        slotLevels: {
            armor: profile.slotLevels.armor,
            weapon: profile.slotLevels.weapon,
        },
        itemSockets,
        wallet: { ...profile.wallet },
        calibrationChips: profile.calibrationChips,
        chipInventory: { ...profile.chipInventory },
    };
}

export function loadoutGrowthOf(
    profile: LoadoutProfileData,
): LoadoutGrowthSnapshot {
    return {
        slotLevels: { ...profile.slotLevels },
        itemSockets: cloneLoadoutProfile(profile).itemSockets,
    };
}

export function itemIdForSlot(
    profile: LoadoutProfileData,
    slot: EquipmentSlot,
): string {
    return slot === 'armor' ? profile.armorId : profile.weaponId;
}

export function setItemIdForSlot(
    profile: LoadoutProfileData,
    slot: EquipmentSlot,
    itemId: string,
): void {
    if (slot === 'armor') {
        profile.armorId = itemId;
    } else {
        profile.weaponId = itemId;
    }
}
