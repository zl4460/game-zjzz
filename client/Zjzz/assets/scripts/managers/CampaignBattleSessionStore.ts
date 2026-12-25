import type {
    CampaignStageMode,
    ServerCampaignBattleSettlement,
    ServerCampaignBattleStart,
} from '../models/CampaignModel';
import { KeyValueStorage } from './BlueprintStore';

export interface CampaignBattleSyncSession {
    started: ServerCampaignBattleStart;
    blueprintId: number;
    configVersion: string;
    campaignVersion: string;
    mode: CampaignStageMode;
    loadoutSignature?: string;
    settlement?: ServerCampaignBattleSettlement;
}

export class CampaignBattleSessionStore {
    constructor(
        private readonly storage: KeyValueStorage,
        private readonly key = 'zjzz.campaign-battle-session.v1',
    ) {}

    save(session: CampaignBattleSyncSession): void {
        this.storage.setItem(this.key, JSON.stringify(session));
    }

    load(): CampaignBattleSyncSession | null {
        const raw = this.storage.getItem(this.key);
        if (!raw) {
            return null;
        }
        try {
            const value = JSON.parse(raw) as Partial<CampaignBattleSyncSession>;
            if (
                !value.started
                || typeof value.started.battleId !== 'string'
                || typeof value.started.stageId !== 'string'
                || typeof value.started.expiresAt !== 'string'
                || typeof value.blueprintId !== 'number'
                || typeof value.configVersion !== 'string'
                || typeof value.campaignVersion !== 'string'
                || (
                    value.mode !== 'NORMAL'
                    && value.mode !== 'ELITE'
                )
            ) {
                return null;
            }
            return {
                started: value.started,
                blueprintId: value.blueprintId,
                configVersion: value.configVersion,
                campaignVersion: value.campaignVersion,
                mode: value.mode,
                loadoutSignature: typeof value.loadoutSignature === 'string'
                    ? value.loadoutSignature
                    : undefined,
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
