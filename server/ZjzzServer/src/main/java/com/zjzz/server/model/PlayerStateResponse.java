package com.zjzz.server.model;

import java.util.Map;

public class PlayerStateResponse {

    private final long id;
    private final String nickname;
    private final String configVersion;
    private final WalletResponse wallet;
    private final Map<String, Integer> inventory;
    private final BlueprintResponse blueprint;
    private final ProgressResponse progress;

    public PlayerStateResponse(
            long id,
            String nickname,
            String configVersion,
            WalletResponse wallet,
            Map<String, Integer> inventory,
            BlueprintResponse blueprint,
            ProgressResponse progress
    ) {
        this.id = id;
        this.nickname = nickname;
        this.configVersion = configVersion;
        this.wallet = wallet;
        this.inventory = inventory;
        this.blueprint = blueprint;
        this.progress = progress;
    }

    public long getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }

    public String getConfigVersion() {
        return configVersion;
    }

    public WalletResponse getWallet() {
        return wallet;
    }

    public Map<String, Integer> getInventory() {
        return inventory;
    }

    public BlueprintResponse getBlueprint() {
        return blueprint;
    }

    public ProgressResponse getProgress() {
        return progress;
    }
}
