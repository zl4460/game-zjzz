package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class LoadoutStateResponse {

    private final long id;
    private final String nickname;
    private final String configVersion;
    private final WalletResponse wallet;
    private final int calibrationChips;
    private final Map<String, Integer> chipInventory;
    private final List<String> unlockedItemIds;
    private final Map<String, String> equipmentLockReasons;
    private final LoadoutBlueprintResponse blueprint;
    private final String message;

    public LoadoutStateResponse(
            long id,
            String nickname,
            String configVersion,
            WalletResponse wallet,
            int calibrationChips,
            Map<String, Integer> chipInventory,
            List<String> unlockedItemIds,
            Map<String, String> equipmentLockReasons,
            LoadoutBlueprintResponse blueprint,
            String message
    ) {
        this.id = id;
        this.nickname = nickname;
        this.configVersion = configVersion;
        this.wallet = wallet;
        this.calibrationChips = calibrationChips;
        this.chipInventory = new LinkedHashMap<>(chipInventory);
        this.unlockedItemIds = List.copyOf(unlockedItemIds);
        this.equipmentLockReasons = new LinkedHashMap<>(equipmentLockReasons);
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

    public List<String> getUnlockedItemIds() {
        return unlockedItemIds;
    }

    public Map<String, String> getEquipmentLockReasons() {
        return equipmentLockReasons;
    }

    public LoadoutBlueprintResponse getBlueprint() {
        return blueprint;
    }

    public String getMessage() {
        return message;
    }
}
