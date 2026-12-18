import {
    LoadoutBackendResult,
    LoadoutHangarBackend,
} from '../models/LoadoutBackendModel';
import {
    EquipmentSlot,
} from '../models/LoadoutModel';
import {
    LoadoutProfileData,
} from '../models/LoadoutProfileModel';
import {
    loadoutProfileFromServer,
    ServerLoadoutState,
} from '../models/LoadoutServerModel';
import { LoadoutCatalogManager } from './LoadoutCatalogManager';
import { NetworkManager } from './NetworkManager';

export class LoadoutNetworkBackend implements LoadoutHangarBackend {
    constructor(
        private readonly network: NetworkManager,
        private readonly catalog: LoadoutCatalogManager,
    ) {}

    async load(): Promise<LoadoutBackendResult> {
        return this.map(await this.network.loadLoadoutState(), '服务端两槽位蓝图已同步');
    }

    async refresh(): Promise<LoadoutBackendResult> {
        return this.map(await this.network.loadLoadoutState(), '服务端状态已同步');
    }

    async saveSelection(
        slot: EquipmentSlot,
        itemId: string,
        profile: LoadoutProfileData,
    ): Promise<LoadoutBackendResult> {
        const blueprint = profile.blueprint;
        if (!blueprint) {
            throw new Error('服务端蓝图尚未同步');
        }
        const state = await this.network.saveLoadoutBlueprint(
            blueprint.id,
            blueprint.version,
            {
                name: blueprint.name,
                configVersion: this.catalog.version,
                selection: {
                    armorId: slot === 'armor' ? itemId : profile.armorId,
                    weaponId: slot === 'weapon' ? itemId : profile.weaponId,
                },
            },
        );
        return this.map(state, '装备已由服务端保存');
    }

    async upgrade(slot: EquipmentSlot): Promise<LoadoutBackendResult> {
        return this.map(
            await this.network.upgradeLoadoutSlot(slot),
            '共享强化已完成',
        );
    }

    async equipChip(
        itemId: string,
        socketIndex: number,
        chipId: string,
    ): Promise<LoadoutBackendResult> {
        return this.map(
            await this.network.equipLoadoutChip(
                itemId,
                socketIndex,
                chipId,
            ),
            '芯片已由服务端保存',
        );
    }

    async removeChip(
        itemId: string,
        socketIndex: number,
    ): Promise<LoadoutBackendResult> {
        return this.map(
            await this.network.removeLoadoutChip(itemId, socketIndex),
            '芯片已卸下并返还库存',
        );
    }

    private map(
        state: ServerLoadoutState,
        fallbackMessage: string,
    ): LoadoutBackendResult {
        return {
            profile: loadoutProfileFromServer(state, this.catalog),
            message: state.message ?? fallbackMessage,
        };
    }
}
