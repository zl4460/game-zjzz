package com.zjzz.server.model;

import java.time.Instant;

public class BattleStartResponse {

    private final String battleId;
    private final long seed;
    private final String configVersion;
    private final String rulesVersion;
    private final Instant expiresAt;

    public BattleStartResponse(
            String battleId,
            long seed,
            String configVersion,
            String rulesVersion,
            Instant expiresAt
    ) {
        this.battleId = battleId;
        this.seed = seed;
        this.configVersion = configVersion;
        this.rulesVersion = rulesVersion;
        this.expiresAt = expiresAt;
    }

    public String getBattleId() {
        return battleId;
    }

    public long getSeed() {
        return seed;
    }

    public String getConfigVersion() {
        return configVersion;
    }

    public String getRulesVersion() {
        return rulesVersion;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }
}
