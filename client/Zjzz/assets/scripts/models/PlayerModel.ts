import { MechBlueprintModel } from './BlueprintModel';
import type {
    GrowthSlot,
    PartGrowthSnapshot,
} from './PartGrowthModel';

export interface WalletModel {
    metal: number;
    crystal: number;
}

/**
 * 当前登录玩家的客户端状态实体。
 * 库存数量只是服务端快照；真正的增减由服务端返回结果后更新。
 */
export class PlayerModel {
    readonly id: number;
    nickname: string;
    wallet: WalletModel;
    readonly inventory: Map<string, number>;
    readonly itemInventory: Map<string, number>;
    readonly slotLevels: Map<GrowthSlot, number>;
    readonly partSockets: Map<string, Map<number, string>>;
    currentBlueprint: MechBlueprintModel | null;

    constructor(
        id: number,
        nickname: string,
        wallet: WalletModel = { metal: 0, crystal: 0 },
    ) {
        this.id = id;
        this.nickname = nickname;
        this.wallet = { ...wallet };
        this.inventory = new Map<string, number>();
        this.itemInventory = new Map<string, number>();
        this.slotLevels = new Map<GrowthSlot, number>();
        this.partSockets = new Map<string, Map<number, string>>();
        this.currentBlueprint = null;
    }

    get ownedPartIds(): ReadonlySet<string> {
        return new Set(
            [...this.inventory.entries()]
                .filter(([, quantity]) => quantity > 0)
                .map(([partId]) => partId),
        );
    }

    hasPart(partId: string): boolean {
        return (this.inventory.get(partId) ?? 0) > 0;
    }

    replaceInventory(entries: Readonly<Record<string, number>>): void {
        this.inventory.clear();
        for (const partId of Object.keys(entries)) {
            const quantity = entries[partId];
            if (quantity > 0) {
                this.inventory.set(partId, quantity);
            }
        }
    }

    replaceItemInventory(entries: Readonly<Record<string, number>>): void {
        this.itemInventory.clear();
        for (const itemId of Object.keys(entries)) {
            const quantity = entries[itemId];
            if (quantity > 0) {
                this.itemInventory.set(itemId, quantity);
            }
        }
    }

    itemQuantity(itemId: string): number {
        return this.itemInventory.get(itemId) ?? 0;
    }

    replacePartGrowth(
        slotLevels: Readonly<Record<string, number>>,
        sockets: Readonly<Record<string, Readonly<Record<string, string>>>>,
    ): void {
        this.slotLevels.clear();
        for (const slot of Object.keys(slotLevels)) {
            this.slotLevels.set(slot as GrowthSlot, slotLevels[slot]);
        }
        this.partSockets.clear();
        for (const partId of Object.keys(sockets)) {
            const partSockets = new Map<number, string>();
            for (const socketKey of Object.keys(sockets[partId] ?? {})) {
                const socketIndex = Number(socketKey);
                const chipId = sockets[partId][socketKey];
                if (Number.isInteger(socketIndex) && chipId) {
                    partSockets.set(socketIndex, chipId);
                }
            }
            if (partSockets.size > 0) {
                this.partSockets.set(partId, partSockets);
            }
        }
    }

    slotLevel(slot: GrowthSlot): number {
        return this.slotLevels.get(slot) ?? 1;
    }

    chipAt(partId: string, socketIndex: number): string | null {
        return this.partSockets.get(partId)?.get(socketIndex) ?? null;
    }

    setSlotLevel(slot: GrowthSlot, level: number): void {
        this.slotLevels.set(slot, level);
    }

    setSocket(partId: string, socketIndex: number, chipId: string | null): void {
        if (!chipId) {
            const sockets = this.partSockets.get(partId);
            sockets?.delete(socketIndex);
            if (sockets && sockets.size === 0) {
                this.partSockets.delete(partId);
            }
            return;
        }
        let sockets = this.partSockets.get(partId);
        if (!sockets) {
            sockets = new Map<number, string>();
            this.partSockets.set(partId, sockets);
        }
        sockets.set(socketIndex, chipId);
    }

    partGrowthSnapshot(): PartGrowthSnapshot {
        const slotLevels: Record<string, number> = {};
        this.slotLevels.forEach((level, slot) => {
            slotLevels[slot] = level;
        });
        const partSockets: Record<string, Record<string, string>> = {};
        this.partSockets.forEach((sockets, partId) => {
            const serialized: Record<string, string> = {};
            sockets.forEach((chipId, socketIndex) => {
                serialized[String(socketIndex)] = chipId;
            });
            partSockets[partId] = serialized;
        });
        return { slotLevels, partSockets };
    }
}
