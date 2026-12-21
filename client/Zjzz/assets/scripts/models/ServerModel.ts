import {
    AssemblyStats,
    BlueprintSelection,
    MechBlueprintModel,
} from './BlueprintModel';
import { PlayerModel } from './PlayerModel';
import type { ServerProgress } from './P1Model';

export interface ServerBlueprint {
    id: number;
    name: string;
    configVersion: string;
    version: number;
    selection: BlueprintSelection;
    stats: AssemblyStats;
    slotLevels?: Record<string, number>;
    partSockets?: Record<string, Record<string, string>>;
    updatedAt: string;
}

export interface ServerWallet {
    metal: number;
    crystal: number;
    version: number;
}

export interface ServerPlayerState {
    id: number;
    nickname: string;
    configVersion: string;
    wallet: ServerWallet;
    inventory: Record<string, number>;
    itemInventory?: Record<string, number>;
    slotLevels?: Record<string, number>;
    partSockets?: Record<string, Record<string, string>>;
    blueprint: ServerBlueprint | null;
    progress: ServerProgress;
}

export interface ServerLogin {
    accessToken: string;
    expiresIn: number;
    player: {
        id: number;
        nickname: string;
    };
}

export interface ServerBattleStart {
    battleId: string;
    seed: number;
    configVersion: string;
    rulesVersion: string;
    expiresAt: string;
}

export interface ServerPartAction {
    wallet: ServerWallet;
    itemInventory: Record<string, number>;
    slotLevels: Record<string, number>;
    partSockets: Record<string, Record<string, string>>;
    message: string;
}

export interface BattleSettlementRequest {
    result: 'VICTORY' | 'DEFEAT';
    durationMs: number;
    waveReached: number;
    bossDefeated: boolean;
    clientDigest: string;
}

export interface ServerBattleSettlement {
    battleId: string;
    result: 'VICTORY' | 'DEFEAT';
    rewards: {
        metal: number;
        crystal: number;
        calibrationChips: number;
        chipRewards?: Record<string, number>;
    };
    settledAt: string;
}

export interface ServerBattleReward {
    metal: number;
    crystal: number;
    calibrationChips: number;
    chipRewards?: Record<string, number>;
}

export interface ServerBattleRewardMilestone {
    completedBefore: number;
    label: string;
    reward: ServerBattleReward;
}

export interface ServerBattleRewardRule {
    prefix: string;
    victory: ServerBattleReward;
    defeat: ServerBattleReward;
    milestones?: ServerBattleRewardMilestone[];
}

export interface ServerBattleRewardCatalog {
    version: string;
    rules: ServerBattleRewardRule[];
}

export interface ServerSuccess<T> {
    data: T;
    requestId: string;
}

export interface ServerErrorBody {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
}

export function playerFromServerState(state: ServerPlayerState): PlayerModel {
    const player = new PlayerModel(
        state.id,
        state.nickname,
        {
            metal: state.wallet.metal,
            crystal: state.wallet.crystal,
        },
    );
    player.replaceInventory(state.inventory);
    player.replaceItemInventory(state.itemInventory ?? {});
    player.replacePartGrowth(
        state.slotLevels ?? {},
        state.partSockets ?? {},
    );
    player.currentBlueprint = state.blueprint
        ? blueprintFromServer(state.blueprint)
        : null;
    return player;
}

export function blueprintFromServer(
    blueprint: ServerBlueprint,
): MechBlueprintModel {
    return new MechBlueprintModel(
        blueprint.name,
        normalizeSelection(blueprint.selection),
        blueprint.id,
        blueprint.version,
        blueprint.stats,
    );
}

export function normalizeSelection(
    selection: Partial<BlueprintSelection>,
): BlueprintSelection {
    return {
        core: selection.core ?? null,
        upper: selection.upper ?? null,
        lower: selection.lower ?? null,
        primaryWeapon: selection.primaryWeapon ?? null,
        secondaryWeapon: selection.secondaryWeapon ?? null,
        aux: selection.aux ?? null,
    };
}
