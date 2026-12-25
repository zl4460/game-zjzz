import { BattleResultModel } from '../models/BattleResultModel';
import {
    BattleSettlementRequest,
    ServerBattleSettlement,
    ServerBattleStart,
} from '../models/ServerModel';
import { BattleSessionStore } from './BattleSessionStore';
import {
    BattleStartArgs,
    NetworkManager,
} from './NetworkManager';

/**
 * Starts one server battle for a launch and settles it at most once locally.
 * Server-side settlement remains the final idempotency authority.
 */
export class BattleSyncManager {
    constructor(
        private readonly network: NetworkManager,
        private readonly store: BattleSessionStore,
    ) {}

    async beginOrResume(args: BattleStartArgs): Promise<ServerBattleStart> {
        const existing = this.store.load();
        const now = Date.now();
        if (
            existing
            && existing.stageId === args.stageId
            && existing.blueprintId === args.blueprintId
            && existing.configVersion === args.configVersion
            && existing.loadoutSignature === args.loadoutSignature
            && existing.expiresAtMs > now
            && !existing.settlement
        ) {
            return {
                battleId: existing.battleId,
                seed: 0,
                configVersion: existing.configVersion,
                rulesVersion: '',
                expiresAt: new Date(existing.expiresAtMs).toISOString(),
            };
        }

        const started = await this.network.startLoadoutBattle(args);
        this.store.save({
            battleId: started.battleId,
            stageId: args.stageId,
            blueprintId: args.blueprintId,
            configVersion: args.configVersion,
            loadoutSignature: args.loadoutSignature,
            expiresAtMs: Date.parse(started.expiresAt),
        });
        return started;
    }

    async settle(
        result: BattleResultModel,
        waveReached: number,
        bossDefeated: boolean,
    ): Promise<ServerBattleSettlement | null> {
        const session = this.store.load();
        if (!session) {
            return null;
        }
        if (session.settlement) {
            return session.settlement;
        }
        const request: BattleSettlementRequest = {
            result: result.winner === 'PLAYER' ? 'VICTORY' : 'DEFEAT',
            durationMs: Math.max(0, Math.round(result.durationSeconds * 1000)),
            waveReached: Math.max(0, Math.min(3, waveReached)),
            bossDefeated,
            clientDigest: battleResultDigest(result),
        };
        const settlement = await this.network.settleBattle(
            session.battleId,
            request,
        );
        this.store.save({
            ...session,
            settlement,
        });
        return settlement;
    }
}

export function battleResultDigest(result: BattleResultModel): string {
    const source = [
        result.winner,
        result.reason,
        result.durationSeconds.toFixed(3),
        result.playerKills,
        result.enemyKills,
    ].join('|');
    let first = 2166136261;
    let second = 2246822519;
    for (let index = 0; index < source.length; index += 1) {
        const code = source.charCodeAt(index);
        first = Math.imul(first ^ code, 16777619);
        second = Math.imul(second ^ code, 3266489917);
    }
    return `sha256:${hex(first)}${hex(second)}`;
}

function hex(value: number): string {
    return `00000000${(value >>> 0).toString(16)}`.slice(-8);
}
