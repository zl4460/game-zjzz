import type { ServerWallet } from './ServerModel';

export interface ServerStageProgress {
    attempts: number;
    completions: number;
    bestDurationMs: number | null;
    lastResult: 'VICTORY' | 'DEFEAT';
}

export interface ServerProgress {
    level: number;
    xp: number;
    xpToNext: number;
    hullCondition: number;
    mainProgress: number;
    arenaRating: number;
    supplyReadyAt: string;
    stages: Record<string, ServerStageProgress>;
}

export interface ProgressAction {
    wallet: ServerWallet;
    progress: ServerProgress;
    message: string;
}

export interface ArenaOpponent {
    id: string;
    nickname: string;
    rating: number;
    power: number;
    stageId: string;
    rewardMetal: number;
    rewardCrystal: number;
}

export interface ArenaBoard {
    arenaRating: number;
    opponents: ArenaOpponent[];
}

export const DEFAULT_PROGRESS: ServerProgress = {
    level: 1,
    xp: 0,
    xpToNext: 180,
    hullCondition: 100,
    mainProgress: 0,
    arenaRating: 1000,
    supplyReadyAt: new Date(0).toISOString(),
    stages: {},
};
