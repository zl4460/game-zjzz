package com.zjzz.server.model;

import java.util.List;

public class BattleRewardCatalog {

    private final String version;
    private final List<BattleRewardRule> rules;

    public BattleRewardCatalog(String version, List<BattleRewardRule> rules) {
        this.version = version;
        this.rules = List.copyOf(rules);
    }

    public String getVersion() {
        return version;
    }

    public List<BattleRewardRule> getRules() {
        return rules;
    }
}
