package com.zjzz.server.model;

public class ArenaOpponentResponse {

    private final String id;
    private final String nickname;
    private final int rating;
    private final int power;
    private final String stageId;
    private final long rewardMetal;
    private final long rewardCrystal;

    public ArenaOpponentResponse(
            String id,
            String nickname,
            int rating,
            int power,
            String stageId,
            long rewardMetal,
            long rewardCrystal
    ) {
        this.id = id;
        this.nickname = nickname;
        this.rating = rating;
        this.power = power;
        this.stageId = stageId;
        this.rewardMetal = rewardMetal;
        this.rewardCrystal = rewardCrystal;
    }

    public String getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }

    public int getRating() {
        return rating;
    }

    public int getPower() {
        return power;
    }

    public String getStageId() {
        return stageId;
    }

    public long getRewardMetal() {
        return rewardMetal;
    }

    public long getRewardCrystal() {
        return rewardCrystal;
    }
}
