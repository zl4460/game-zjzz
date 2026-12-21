package com.zjzz.server.model;

import java.util.List;

public class BattleRewardRule {

    private final String prefix;
    private final BattleReward victory;
    private final BattleReward defeat;
    private final List<BattleRewardMilestone> milestones;

    public BattleRewardRule(
            String prefix,
            BattleReward victory,
            BattleReward defeat
    ) {
        this(prefix, victory, defeat, List.of());
    }

    public BattleRewardRule(
            String prefix,
            BattleReward victory,
            BattleReward defeat,
            List<BattleRewardMilestone> milestones
    ) {
        this.prefix = prefix;
        this.victory = victory;
        this.defeat = defeat;
        this.milestones = List.copyOf(milestones);
    }

    public String getPrefix() {
        return prefix;
    }

    public BattleReward getVictory() {
        return victory;
    }

    public BattleReward getDefeat() {
        return defeat;
    }

    public List<BattleRewardMilestone> getMilestones() {
        return milestones;
    }
}
