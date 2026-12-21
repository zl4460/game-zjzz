package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class RewardResponse {

    private long metal;
    private long crystal;
    private int calibrationChips;
    private Map<String, Integer> chipRewards = new LinkedHashMap<>();

    public RewardResponse() {
    }

    public RewardResponse(long metal, long crystal, int calibrationChips) {
        this(metal, crystal, calibrationChips, Map.of());
    }

    public RewardResponse(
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

    public void setMetal(long metal) {
        this.metal = metal;
    }

    public long getCrystal() {
        return crystal;
    }

    public void setCrystal(long crystal) {
        this.crystal = crystal;
    }

    public int getCalibrationChips() {
        return calibrationChips;
    }

    public void setCalibrationChips(int calibrationChips) {
        this.calibrationChips = calibrationChips;
    }

    public Map<String, Integer> getChipRewards() {
        return chipRewards;
    }

    public void setChipRewards(Map<String, Integer> chipRewards) {
        this.chipRewards = chipRewards == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(chipRewards);
    }
}
