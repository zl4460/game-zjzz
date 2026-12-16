package com.zjzz.server.model;

public class PartUpgradeCost {

    private final int targetLevel;
    private final long metal;
    private final long crystal;
    private final int calibrationChips;

    public PartUpgradeCost(
            int targetLevel,
            long metal,
            long crystal,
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

    public long getMetal() {
        return metal;
    }

    public long getCrystal() {
        return crystal;
    }

    public int getCalibrationChips() {
        return calibrationChips;
    }
}
