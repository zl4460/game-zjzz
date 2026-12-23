package com.zjzz.server.model;

public class CampaignBattleSettleRequest {

    private String result;
    private long durationMs;
    private int waveReached;
    private boolean bossDefeated;
    private double hpRatio;
    private int optionalObjectivesCompleted;
    private int optionalObjectivesTotal;
    private int protectedTargetsLost;
    private String clientDigest;

    public String getResult() {
        return result;
    }

    public void setResult(String result) {
        this.result = result;
    }

    public long getDurationMs() {
        return durationMs;
    }

    public void setDurationMs(long durationMs) {
        this.durationMs = durationMs;
    }

    public int getWaveReached() {
        return waveReached;
    }

    public void setWaveReached(int waveReached) {
        this.waveReached = waveReached;
    }

    public boolean isBossDefeated() {
        return bossDefeated;
    }

    public void setBossDefeated(boolean bossDefeated) {
        this.bossDefeated = bossDefeated;
    }

    public double getHpRatio() {
        return hpRatio;
    }

    public void setHpRatio(double hpRatio) {
        this.hpRatio = hpRatio;
    }

    public int getOptionalObjectivesCompleted() {
        return optionalObjectivesCompleted;
    }

    public void setOptionalObjectivesCompleted(int optionalObjectivesCompleted) {
        this.optionalObjectivesCompleted = optionalObjectivesCompleted;
    }

    public int getOptionalObjectivesTotal() {
        return optionalObjectivesTotal;
    }

    public void setOptionalObjectivesTotal(int optionalObjectivesTotal) {
        this.optionalObjectivesTotal = optionalObjectivesTotal;
    }

    public int getProtectedTargetsLost() {
        return protectedTargetsLost;
    }

    public void setProtectedTargetsLost(int protectedTargetsLost) {
        this.protectedTargetsLost = protectedTargetsLost;
    }

    public String getClientDigest() {
        return clientDigest;
    }

    public void setClientDigest(String clientDigest) {
        this.clientDigest = clientDigest;
    }
}
