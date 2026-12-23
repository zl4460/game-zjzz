package com.zjzz.server.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class CampaignOverviewResponse {

    private final CampaignCatalog catalog;
    private final long playerId;
    private final FuelView fuel;
    private final List<StageView> stages;
    private final List<QuestView> quests;

    public CampaignOverviewResponse(
            CampaignCatalog catalog,
            long playerId,
            FuelView fuel,
            List<StageView> stages,
            List<QuestView> quests
    ) {
        this.catalog = catalog;
        this.playerId = playerId;
        this.fuel = fuel;
        this.stages = new ArrayList<>(stages);
        this.quests = new ArrayList<>(quests);
    }

    public CampaignCatalog getCatalog() {
        return catalog;
    }

    public long getPlayerId() {
        return playerId;
    }

    public FuelView getFuel() {
        return fuel;
    }

    public List<StageView> getStages() {
        return stages;
    }

    public List<QuestView> getQuests() {
        return quests;
    }

    public static class FuelView {
        private final int fuel;
        private final int cap;
        private final int secondsToNextPoint;
        private final boolean full;
        private final Instant recoveryAnchorAt;
        private final Instant fullAt;

        public FuelView(
                int fuel,
                int cap,
                int secondsToNextPoint,
                boolean full,
                Instant recoveryAnchorAt,
                Instant fullAt
        ) {
            this.fuel = fuel;
            this.cap = cap;
            this.secondsToNextPoint = secondsToNextPoint;
            this.full = full;
            this.recoveryAnchorAt = recoveryAnchorAt;
            this.fullAt = fullAt;
        }

        public int getFuel() {
            return fuel;
        }

        public int getCap() {
            return cap;
        }

        public int getSecondsToNextPoint() {
            return secondsToNextPoint;
        }

        public boolean isFull() {
            return full;
        }

        public Instant getRecoveryAnchorAt() {
            return recoveryAnchorAt;
        }

        public Instant getFullAt() {
            return fullAt;
        }
    }

    public static class StageView {
        private final String id;
        private final String chapterId;
        private final int order;
        private final String displayName;
        private final String clientConfigPath;
        private final String battleStageId;
        private final List<String> prerequisiteStageIds;
        private final List<ModeView> modes;

        public StageView(
                String id,
                String chapterId,
                int order,
                String displayName,
                String clientConfigPath,
                String battleStageId,
                List<String> prerequisiteStageIds,
                List<ModeView> modes
        ) {
            this.id = id;
            this.chapterId = chapterId;
            this.order = order;
            this.displayName = displayName;
            this.clientConfigPath = clientConfigPath;
            this.battleStageId = battleStageId;
            this.prerequisiteStageIds = new ArrayList<>(
                    prerequisiteStageIds
            );
            this.modes = new ArrayList<>(modes);
        }

        public String getId() {
            return id;
        }

        public String getChapterId() {
            return chapterId;
        }

        public int getOrder() {
            return order;
        }

        public String getDisplayName() {
            return displayName;
        }

        public String getClientConfigPath() {
            return clientConfigPath;
        }

        public String getBattleStageId() {
            return battleStageId;
        }

        public List<String> getPrerequisiteStageIds() {
            return prerequisiteStageIds;
        }

        public List<ModeView> getModes() {
            return modes;
        }
    }

    public static class ModeView {
        private final String mode;
        private final boolean unlocked;
        private final String lockReason;
        private final int fuelCost;
        private final int attempts;
        private final int completions;
        private final String bestRating;
        private final Long bestDurationMs;
        private final Map<String, String> ratingRewardStates;

        public ModeView(
                String mode,
                boolean unlocked,
                String lockReason,
                int fuelCost,
                int attempts,
                int completions,
                String bestRating,
                Long bestDurationMs,
                Map<String, String> ratingRewardStates
        ) {
            this.mode = mode;
            this.unlocked = unlocked;
            this.lockReason = lockReason;
            this.fuelCost = fuelCost;
            this.attempts = attempts;
            this.completions = completions;
            this.bestRating = bestRating;
            this.bestDurationMs = bestDurationMs;
            this.ratingRewardStates = new LinkedHashMap<>(
                    ratingRewardStates
            );
        }

        public String getMode() {
            return mode;
        }

        public boolean isUnlocked() {
            return unlocked;
        }

        public String getLockReason() {
            return lockReason;
        }

        public int getFuelCost() {
            return fuelCost;
        }

        public int getAttempts() {
            return attempts;
        }

        public int getCompletions() {
            return completions;
        }

        public String getBestRating() {
            return bestRating;
        }

        public Long getBestDurationMs() {
            return bestDurationMs;
        }

        public Map<String, String> getRatingRewardStates() {
            return ratingRewardStates;
        }
    }

    public static class QuestView {
        private final String id;
        private final String kind;
        private final String title;
        private final String summary;
        private final String status;
        private final List<QuestStepView> steps;

        @JsonCreator
        public QuestView(
                @JsonProperty("id") String id,
                @JsonProperty("kind") String kind,
                @JsonProperty("title") String title,
                @JsonProperty("summary") String summary,
                @JsonProperty("status") String status,
                @JsonProperty("steps") List<QuestStepView> steps
        ) {
            this.id = id;
            this.kind = kind;
            this.title = title;
            this.summary = summary;
            this.status = status;
            this.steps = new ArrayList<>(steps);
        }

        public String getId() {
            return id;
        }

        public String getKind() {
            return kind;
        }

        public String getTitle() {
            return title;
        }

        public String getSummary() {
            return summary;
        }

        public String getStatus() {
            return status;
        }

        public List<QuestStepView> getSteps() {
            return steps;
        }
    }

    public static class QuestStepView {
        private final String id;
        private final String title;
        private final boolean optional;
        private final String status;

        @JsonCreator
        public QuestStepView(
                @JsonProperty("id") String id,
                @JsonProperty("title") String title,
                @JsonProperty("optional") boolean optional,
                @JsonProperty("status") String status
        ) {
            this.id = id;
            this.title = title;
            this.optional = optional;
            this.status = status;
        }

        public String getId() {
            return id;
        }

        public String getTitle() {
            return title;
        }

        public boolean isOptional() {
            return optional;
        }

        public String getStatus() {
            return status;
        }
    }
}
