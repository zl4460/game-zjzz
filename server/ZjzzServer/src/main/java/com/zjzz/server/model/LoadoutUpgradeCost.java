package com.zjzz.server.model;

public class LoadoutUpgradeCost {

    private final int targetLevel;
    private final int metal;
    private final int crystal;
    private final int calibrationChips;

    public LoadoutUpgradeCost(
            int targetLevel,
            int metal,
            int crystal,
            int calibrationChips
    ) {
        this.targetLevel = targetLevel;
        this.metal = metal;
        this.crystal = crystal;
        this.calibrationChips = calibrationChips;
    }

    public int getTargetLevel() {
        return targetLevel;
    }

    public int getMetal() {
        return metal;
    }

    public int getCrystal() {
        return crystal;
    }

    public int getCalibrationChips() {
        return calibrationChips;
    }
}
