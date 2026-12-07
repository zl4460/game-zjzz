import { MechBlueprintModel } from './BlueprintModel';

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
}
