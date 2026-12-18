import { KeyValueStorage } from './BlueprintStore';
import { ServerBattleSettlement } from '../models/ServerModel';

export interface BattleSyncSession {
    battleId: string;
    stageId: string;
    blueprintId: number;
    configVersion: string;
    loadoutSignature?: string;
    expiresAtMs: number;
    settlement?: ServerBattleSettlement;
}

/**
 * Persists the active server battle across Hangar and WarTest scene switches.
 */
export class BattleSessionStore {
    constructor(
        private readonly storage: KeyValueStorage,
        private readonly key = 'zjzz.battle-session.v1',
    ) {}

    save(session: BattleSyncSession): void {
        this.storage.setItem(this.key, JSON.stringify(session));
    }

    load(): BattleSyncSession | null {
        const raw = this.storage.getItem(this.key);
        if (!raw) {
            return null;
        }
        try {
            const value = JSON.parse(raw) as Partial<BattleSyncSession>;
            if (
                typeof value.battleId !== 'string'
                || typeof value.stageId !== 'string'
                || typeof value.blueprintId !== 'number'
                || typeof value.configVersion !== 'string'
                || typeof value.expiresAtMs !== 'number'
            ) {
                return null;
            }
            return {
                battleId: value.battleId,
                stageId: value.stageId,
                blueprintId: value.blueprintId,
                configVersion: value.configVersion,
                loadoutSignature: typeof value.loadoutSignature === 'string'
                    ? value.loadoutSignature
                    : undefined,
                expiresAtMs: value.expiresAtMs,
                settlement: value.settlement,
            };
        } catch {
            return null;
        }
    }

    clear(): void {
        this.storage.setItem(this.key, '');
    }
}
