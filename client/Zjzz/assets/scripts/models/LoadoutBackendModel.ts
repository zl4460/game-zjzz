import { EquipmentSlot } from './LoadoutModel';
import { LoadoutProfileData } from './LoadoutProfileModel';

export interface LoadoutBackendResult {
    profile: LoadoutProfileData;
    message: string;
}

export interface LoadoutHangarBackend {
    load(): Promise<LoadoutBackendResult>;
    refresh(): Promise<LoadoutBackendResult>;
    saveSelection(
        slot: EquipmentSlot,
        itemId: string,
        profile: LoadoutProfileData,
    ): Promise<LoadoutBackendResult>;
    upgrade(slot: EquipmentSlot): Promise<LoadoutBackendResult>;
    equipChip(
        itemId: string,
        socketIndex: number,
        chipId: string,
    ): Promise<LoadoutBackendResult>;
    removeChip(
        itemId: string,
        socketIndex: number,
    ): Promise<LoadoutBackendResult>;
}
