package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class LoadoutStateResponse {

    private final long id;
    private final String nickname;
    private final String configVersion;
    private final WalletResponse wallet;
    private final int calibrationChips;
    private final Map<String, Integer> chipInventory;
    private final LoadoutBlueprintResponse blueprint;
    private final String message;

    public LoadoutStateResponse(
            long id,
            String nickname,
            String configVersion,
            WalletResponse wallet,
            int calibrationChips,
            Map<String, Integer> chipInventory,
            LoadoutBlueprintResponse blueprint,
            String message
    ) {
        this.id = id;
        this.nickname = nickname;
        this.configVersion = configVersion;
        this.wallet = wallet;
        this.calibrationChips = calibrationChips;
        this.chipInventory = new LinkedHashMap<>(chipInventory);
        this.blueprint = blueprint;
        this.message = message;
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

    public int getCalibrationChips() {
        return calibrationChips;
    }

    public Map<String, Integer> getChipInventory() {
        return chipInventory;
    }

    public LoadoutBlueprintResponse getBlueprint() {
        return blueprint;
    }

    public String getMessage() {
        return message;
    }
}
