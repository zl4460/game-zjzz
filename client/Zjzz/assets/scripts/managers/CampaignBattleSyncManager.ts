import type {
    CampaignStageMode,
    ServerCampaignBattleSettlement,
    ServerCampaignBattleStart,
} from '../models/CampaignModel';
import {
    CampaignBattleSessionStore,
    CampaignBattleSyncSession,
} from './CampaignBattleSessionStore';
import {
    CampaignBattleStartArgs,
    NetworkManager,
} from './NetworkManager';

export interface CampaignBattleSettlementEvidence {
    result: 'VICTORY' | 'DEFEAT';
    durationMs: number;
    waveReached: number;
    bossDefeated: boolean;
    hpRatio: number;
    optionalObjectivesCompleted: number;
    optionalObjectivesTotal: number;
    protectedTargetsLost: number;
    clientDigest: string;
}

export interface CampaignBattleSyncArgs extends CampaignBattleStartArgs {
    loadoutSignature?: string;
}

/**
 * Campaign battle sessions are separate from legacy loadout battles so fuel
 * is charged once and only the campaign settlement endpoint can grant rewards.
 */
export class CampaignBattleSyncManager {
    constructor(
        private readonly network: NetworkManager,
        private readonly store: CampaignBattleSessionStore,
    ) {}

    async beginOrResume(
        args: CampaignBattleSyncArgs,
    ): Promise<ServerCampaignBattleStart> {
        const existing = this.store.load();
        if (
            existing
            && this.matches(existing, args)
            && Date.parse(existing.started.expiresAt) > Date.now()
            && !existing.settlement
        ) {
            return existing.started;
        }

        const started = await this.network.startCampaignBattle({
            stageId: args.stageId,
            blueprintId: args.blueprintId,
            configVersion: args.configVersion,
            campaignVersion: args.campaignVersion,
            mode: args.mode,
        });
        this.store.save({
            started,
            blueprintId: args.blueprintId,
            configVersion: args.configVersion,
            campaignVersion: args.campaignVersion,
            mode: args.mode,
            loadoutSignature: args.loadoutSignature,
        });
        return started;
    }

    async settle(
        evidence: CampaignBattleSettlementEvidence,
    ): Promise<ServerCampaignBattleSettlement | null> {
        const session = this.store.load();
        if (!session) {
            return null;
        }
        if (session.settlement) {
            return session.settlement;
        }
        const optionalObjectivesTotal = Math.max(
            0,
            Math.round(evidence.optionalObjectivesTotal),
        );
        const optionalObjectivesCompleted = Math.min(
            optionalObjectivesTotal,
            Math.max(0, Math.round(evidence.optionalObjectivesCompleted)),
        );
        const settlement = await this.network.settleCampaignBattle(
            session.started.battleId,
            {
                result: evidence.result,
                durationMs: Math.max(
                    0,
                    Math.round(evidence.durationMs),
                ),
                waveReached: Math.max(0, Math.round(evidence.waveReached)),
                bossDefeated: evidence.bossDefeated,
                hpRatio: clamp(evidence.hpRatio, 0, 1),
                optionalObjectivesCompleted,
                optionalObjectivesTotal,
                protectedTargetsLost: Math.max(
                    0,
                    Math.round(evidence.protectedTargetsLost),
                ),
                clientDigest: evidence.clientDigest,
            },
        );
        this.store.save({
            ...session,
            settlement,
        });
        return settlement;
    }

    private matches(
        session: CampaignBattleSyncSession,
        args: CampaignBattleSyncArgs,
    ): boolean {
        return session.started.stageId === args.stageId
            && session.mode === args.mode
            && session.blueprintId === args.blueprintId
            && session.configVersion === args.configVersion
            && session.campaignVersion === args.campaignVersion
            && session.loadoutSignature === args.loadoutSignature;
    }
}

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.max(minimum, Math.min(maximum, value));
}
