package com.zjzz.server.model;

public class RewardResponse {

    private final long metal;
    private final long crystal;
    private final int calibrationChips;

    public RewardResponse(long metal, long crystal, int calibrationChips) {
        this.metal = metal;
        this.crystal = crystal;
        this.calibrationChips = calibrationChips;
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
