package com.zjzz.server.model;

public class BattleRewardRule {

    private final String prefix;
    private final BattleReward victory;
    private final BattleReward defeat;

    public BattleRewardRule(
            String prefix,
            BattleReward victory,
            BattleReward defeat
    ) {
        this.prefix = prefix;
        this.victory = victory;
        this.defeat = defeat;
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
}
