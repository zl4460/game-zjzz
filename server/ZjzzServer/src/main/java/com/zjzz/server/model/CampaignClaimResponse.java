package com.zjzz.server.model;

import com.zjzz.server.model.CampaignCatalog.RewardBundle;

import java.time.Instant;

public class CampaignClaimResponse {

    private final String stageId;
    private final String mode;
    private final String rating;
    private final boolean alreadyClaimed;
    private final RewardBundle reward;
    private final Instant claimedAt;

    public CampaignClaimResponse(
            String stageId,
            String mode,
            String rating,
            boolean alreadyClaimed,
            RewardBundle reward,
            Instant claimedAt
    ) {
        this.stageId = stageId;
        this.mode = mode;
        this.rating = rating;
        this.alreadyClaimed = alreadyClaimed;
        this.reward = reward;
        this.claimedAt = claimedAt;
    }

    public String getStageId() {
        return stageId;
    }

    public String getMode() {
        return mode;
    }

    public String getRating() {
        return rating;
    }

    public boolean isAlreadyClaimed() {
        return alreadyClaimed;
    }

    public RewardBundle getReward() {
        return reward;
    }

    public Instant getClaimedAt() {
        return claimedAt;
    }
}
