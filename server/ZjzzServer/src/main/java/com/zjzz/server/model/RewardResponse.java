package com.zjzz.server.model;

public class RewardResponse {

    private final long metal;
    private final long crystal;

    public RewardResponse(long metal, long crystal) {
        this.metal = metal;
        this.crystal = crystal;
    }

    public long getMetal() {
        return metal;
    }

    public long getCrystal() {
        return crystal;
    }
}
