package com.zjzz.server.model;

public class BattleSettleRequest {

    private String result;
    private long durationMs;
    private int waveReached;
    private boolean bossDefeated;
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

    public String getClientDigest() {
        return clientDigest;
    }

    public void setClientDigest(String clientDigest) {
        this.clientDigest = clientDigest;
    }
}
