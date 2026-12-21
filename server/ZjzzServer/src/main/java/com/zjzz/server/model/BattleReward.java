package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class BattleReward {

    private final long metal;
    private final long crystal;
    private final int calibrationChips;
    private final Map<String, Integer> chipRewards;

    public BattleReward(long metal, long crystal, int calibrationChips) {
        this(metal, crystal, calibrationChips, Map.of());
    }

    public BattleReward(
            long metal,
            long crystal,
            int calibrationChips,
            Map<String, Integer> chipRewards
    ) {
        this.metal = metal;
        this.crystal = crystal;
        this.calibrationChips = calibrationChips;
        this.chipRewards = new LinkedHashMap<>(chipRewards);
    }

    public long getMetal() {
        return metal;
    }

    public long getCrystal() {
        return crystal;
    }

    public int getCalibrationChips() {
        return calibrationChips;
    }

    public Map<String, Integer> getChipRewards() {
        return chipRewards;
    }
}
