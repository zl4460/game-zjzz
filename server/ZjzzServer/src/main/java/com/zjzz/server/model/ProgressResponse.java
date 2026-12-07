package com.zjzz.server.model;

import java.time.Instant;
import java.util.Map;

public class ProgressResponse {

    private final int level;
    private final int xp;
    private final int xpToNext;
    private final int hullCondition;
    private final int mainProgress;
    private final int arenaRating;
    private final Instant supplyReadyAt;
    private final Map<String, StageProgressResponse> stages;

    public ProgressResponse(
            int level,
            int xp,
            int xpToNext,
            int hullCondition,
            int mainProgress,
            int arenaRating,
            Instant supplyReadyAt,
            Map<String, StageProgressResponse> stages
    ) {
        this.level = level;
        this.xp = xp;
        this.xpToNext = xpToNext;
        this.hullCondition = hullCondition;
        this.mainProgress = mainProgress;
        this.arenaRating = arenaRating;
        this.supplyReadyAt = supplyReadyAt;
        this.stages = stages;
    }

    public int getLevel() {
        return level;
    }

    public int getXp() {
        return xp;
    }

    public int getXpToNext() {
        return xpToNext;
    }

    public int getHullCondition() {
        return hullCondition;
    }

    public int getMainProgress() {
        return mainProgress;
    }

    public int getArenaRating() {
        return arenaRating;
    }

    public Instant getSupplyReadyAt() {
        return supplyReadyAt;
    }

    public Map<String, StageProgressResponse> getStages() {
        return stages;
    }
}
