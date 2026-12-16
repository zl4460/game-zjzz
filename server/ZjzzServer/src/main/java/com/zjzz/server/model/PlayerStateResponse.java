package com.zjzz.server.model;

import java.util.Map;

public class PlayerStateResponse {

    private final long id;
    private final String nickname;
    private final String configVersion;
    private final WalletResponse wallet;
    private final Map<String, Integer> inventory;
    private final Map<String, Integer> itemInventory;
    private final Map<String, Integer> slotLevels;
    private final Map<String, Map<Integer, String>> partSockets;
    private final BlueprintResponse blueprint;
    private final ProgressResponse progress;

    public PlayerStateResponse(
            long id,
            String nickname,
            String configVersion,
            WalletResponse wallet,
            Map<String, Integer> inventory,
            Map<String, Integer> itemInventory,
            Map<String, Integer> slotLevels,
            Map<String, Map<Integer, String>> partSockets,
            BlueprintResponse blueprint,
            ProgressResponse progress
    ) {
        this.id = id;
        this.nickname = nickname;
        this.configVersion = configVersion;
        this.wallet = wallet;
        this.inventory = inventory;
        this.itemInventory = itemInventory;
        this.slotLevels = slotLevels;
        this.partSockets = partSockets;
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

    public Map<String, Integer> getItemInventory() {
        return itemInventory;
    }

    public Map<String, Integer> getSlotLevels() {
        return slotLevels;
    }

    public Map<String, Map<Integer, String>> getPartSockets() {
        return partSockets;
    }

    public BlueprintResponse getBlueprint() {
        return blueprint;
    }

    public ProgressResponse getProgress() {
        return progress;
    }
}
