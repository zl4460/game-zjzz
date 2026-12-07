import { PlayerModel } from '../models/PlayerModel';

/**
 * 玩家状态管理类。
 * 负责保存当前玩家及库存快照，所有更新入口都来自登录或服务端响应。
 */
export class PlayerManager {
    private current: PlayerModel | null = null;

    get player(): PlayerModel | null {
        return this.current;
    }

    replace(player: PlayerModel): void {
        this.current = player;
    }

    clear(): void {
        this.current = null;
    }

    owns(partId: string): boolean {
        return this.current?.hasPart(partId) ?? false;
    }
}
