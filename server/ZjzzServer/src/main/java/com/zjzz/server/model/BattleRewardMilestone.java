package com.zjzz.server.model;

public class BattleRewardMilestone {

    private final int completedBefore;
    private final String label;
    private final BattleReward reward;

    public BattleRewardMilestone(
            int completedBefore,
            String label,
            BattleReward reward
    ) {
        this.completedBefore = completedBefore;
        this.label = label;
        this.reward = reward;
    }

    public int getCompletedBefore() {
        return completedBefore;
    }

    public String getLabel() {
        return label;
    }

    public BattleReward getReward() {
        return reward;
    }
}
