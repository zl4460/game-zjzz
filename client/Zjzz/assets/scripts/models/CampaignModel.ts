export type CampaignStageMode = 'NORMAL' | 'ELITE';
export type CampaignStageRating = 'CLEAR' | 'EXCELLENT' | 'PERFECT';
export type CampaignRatingRewardState = 'LOCKED' | 'AVAILABLE' | 'CLAIMED';
export type CampaignQuestStatus =
    | 'LOCKED'
    | 'AVAILABLE'
    | 'ACTIVE'
    | 'COMPLETED';
export type CampaignQuestStepStatus =
    | 'LOCKED'
    | 'ACTIVE'
    | 'COMPLETED';

export interface CampaignRewardBundle {
    metal: number;
    crystal: number;
    items: Record<string, number>;
    chips: Record<string, number>;
}

export interface CampaignRatingCondition {
    type: string;
    value: number;
}

export interface CampaignRatingRuleSet {
    ruleVersion: string;
    excellent: CampaignRatingCondition[];
    perfect: CampaignRatingCondition[];
}

export interface CampaignStageModeDefinition {
    mode: CampaignStageMode;
    fuelCost: number;
    requiresNormalClear: boolean;
    ratingRules: CampaignRatingRuleSet;
    repeatReward: CampaignRewardBundle;
    ratingRewards: Record<CampaignStageRating, CampaignRewardBundle>;
}

export interface CampaignStageDefinition {
    id: string;
    chapterId: string;
    order: number;
    displayName: string;
    clientConfigPath: string;
    battleStageId: string;
    prerequisiteStageIds: string[];
    modes: Record<CampaignStageMode, CampaignStageModeDefinition>;
}

export interface CampaignConditionDefinition {
    type: string;
    targetId?: string;
    stageId?: string;
    mode?: CampaignStageMode;
    rating?: CampaignStageRating;
}

export interface CampaignQuestStepDefinition {
    id: string;
    title: string;
    optional: boolean;
    objective: CampaignConditionDefinition;
}

export interface CampaignQuestDefinition {
    id: string;
    kind: string;
    order: number;
    title: string;
    summary: string;
    prerequisites: CampaignConditionDefinition[];
    autoAccept: boolean;
    steps: CampaignQuestStepDefinition[];
    reward: CampaignRewardBundle;
}

export interface CampaignCatalog {
    version: string;
    fuel: {
        initial: number;
        cap: number;
        secondsPerPoint: number;
    };
    stages: CampaignStageDefinition[];
    quests: CampaignQuestDefinition[];
}

export interface CampaignFuelView {
    fuel: number;
    cap: number;
    secondsToNextPoint: number;
    full: boolean;
    recoveryAnchorAt: string;
    fullAt: string;
}

export interface CampaignModeView {
    mode: CampaignStageMode;
    unlocked: boolean;
    lockReason?: string;
    fuelCost: number;
    attempts: number;
    completions: number;
    bestRating?: CampaignStageRating;
    bestDurationMs?: number;
    ratingRewardStates: Record<
        CampaignStageRating,
        CampaignRatingRewardState
    >;
}

export interface CampaignStageView {
    id: string;
    chapterId: string;
    order: number;
    displayName: string;
    clientConfigPath: string;
    battleStageId: string;
    prerequisiteStageIds: string[];
    modes: CampaignModeView[];
}

export interface CampaignQuestStepView {
    id: string;
    title: string;
    optional: boolean;
    status: CampaignQuestStepStatus;
}

export interface CampaignQuestView {
    id: string;
    kind: string;
    title: string;
    summary: string;
    status: CampaignQuestStatus;
    steps: CampaignQuestStepView[];
}

export interface CampaignOverview {
    catalog: CampaignCatalog;
    playerId: number;
    fuel: CampaignFuelView;
    stages: CampaignStageView[];
    quests: CampaignQuestView[];
}

export interface CampaignBattleStartRequest {
    blueprintId: number;
    configVersion: string;
    campaignVersion: string;
    mode: CampaignStageMode;
}

export interface ServerCampaignBattleStart {
    battleId: string;
    stageId: string;
    battleStageId: string;
    mode: CampaignStageMode;
    fuelCost: number;
    fuelRemaining: number;
    campaignVersion: string;
    loadoutVersion: string;
    rulesVersion: string;
    seed: number;
    expiresAt: string;
}

export interface CampaignBattleSettlementRequest {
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

export interface ServerCampaignBattleSettlement {
    battleId: string;
    result: 'VICTORY' | 'DEFEAT';
    rating?: CampaignStageRating;
    repeatReward: CampaignRewardBundle;
    newlyAvailableRatingRewards: CampaignStageRating[];
    completedQuestIds: string[];
    quests: CampaignQuestView[];
    settledAt: string;
}

export interface ServerCampaignRatingClaim {
    stageId: string;
    mode: CampaignStageMode;
    rating: CampaignStageRating;
    alreadyClaimed: boolean;
    reward: CampaignRewardBundle;
    claimedAt: string;
}

export const EMPTY_CAMPAIGN_REWARD: CampaignRewardBundle = {
    metal: 0,
    crystal: 0,
    items: {},
    chips: {},
};

export function campaignRatingRank(
    rating: CampaignStageRating | undefined,
): number {
    if (rating === 'PERFECT') {
        return 3;
    }
    if (rating === 'EXCELLENT') {
        return 2;
    }
    if (rating === 'CLEAR') {
        return 1;
    }
    return 0;
}

export function campaignRatingLabel(
    rating: CampaignStageRating,
): string {
    if (rating === 'PERFECT') {
        return '完美通关';
    }
    if (rating === 'EXCELLENT') {
        return '优秀通关';
    }
    return '普通通关';
}

export function findCampaignStage(
    overview: CampaignOverview,
    stageId: string,
): CampaignStageView | null {
    return overview.stages.find((stage) => stage.id === stageId) ?? null;
}

export function findCampaignMode(
    stage: CampaignStageView | null,
    mode: CampaignStageMode,
): CampaignModeView | null {
    return stage?.modes.find((candidate) => candidate.mode === mode) ?? null;
}
