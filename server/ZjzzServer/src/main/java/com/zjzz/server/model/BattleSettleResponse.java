package com.zjzz.server.model;

import java.time.Instant;

public class BattleSettleResponse {

    private String battleId;
    private String result;
    private RewardResponse rewards;
    private Instant settledAt;

    public BattleSettleResponse() {
    }

    public BattleSettleResponse(
            String battleId,
            String result,
            RewardResponse rewards,
            Instant settledAt
    ) {
        this.battleId = battleId;
        this.result = result;
        this.rewards = rewards;
        this.settledAt = settledAt;
    }

    public String getBattleId() {
        return battleId;
    }

    public void setBattleId(String battleId) {
        this.battleId = battleId;
    }

    public String getResult() {
        return result;
    }

    public void setResult(String result) {
        this.result = result;
    }

    public RewardResponse getRewards() {
        return rewards;
    }

    public void setRewards(RewardResponse rewards) {
        this.rewards = rewards;
    }

    public Instant getSettledAt() {
        return settledAt;
    }

    public void setSettledAt(Instant settledAt) {
        this.settledAt = settledAt;
    }
}
