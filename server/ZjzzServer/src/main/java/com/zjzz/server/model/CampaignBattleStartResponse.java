package com.zjzz.server.model;

import java.time.Instant;

public class CampaignBattleStartResponse {

    private final String battleId;
    private final String stageId;
    private final String battleStageId;
    private final String mode;
    private final int fuelCost;
    private final int fuelRemaining;
    private final String campaignVersion;
    private final String loadoutVersion;
    private final String rulesVersion;
    private final long seed;
    private final Instant expiresAt;

    public CampaignBattleStartResponse(
            String battleId,
            String stageId,
            String battleStageId,
            String mode,
            int fuelCost,
            int fuelRemaining,
            String campaignVersion,
            String loadoutVersion,
            String rulesVersion,
            long seed,
            Instant expiresAt
    ) {
        this.battleId = battleId;
        this.stageId = stageId;
        this.battleStageId = battleStageId;
        this.mode = mode;
        this.fuelCost = fuelCost;
        this.fuelRemaining = fuelRemaining;
        this.campaignVersion = campaignVersion;
        this.loadoutVersion = loadoutVersion;
        this.rulesVersion = rulesVersion;
        this.seed = seed;
        this.expiresAt = expiresAt;
    }

    public String getBattleId() {
        return battleId;
    }

    public String getStageId() {
        return stageId;
    }

    public String getBattleStageId() {
        return battleStageId;
    }

    public String getMode() {
        return mode;
    }

    public int getFuelCost() {
        return fuelCost;
    }

    public int getFuelRemaining() {
        return fuelRemaining;
    }

    public String getCampaignVersion() {
        return campaignVersion;
    }

    public String getLoadoutVersion() {
        return loadoutVersion;
    }

    public String getRulesVersion() {
        return rulesVersion;
    }

    public long getSeed() {
        return seed;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }
}
