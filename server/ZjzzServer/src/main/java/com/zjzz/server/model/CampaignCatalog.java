package com.zjzz.server.model;

import com.fasterxml.jackson.annotation.JsonIgnore;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class CampaignCatalog {

    private String version;
    private FuelConfig fuel = new FuelConfig();
    private List<StageDefinition> stages = new ArrayList<>();
    private List<QuestDefinition> quests = new ArrayList<>();

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public FuelConfig getFuel() {
        return fuel;
    }

    public void setFuel(FuelConfig fuel) {
        this.fuel = fuel == null ? new FuelConfig() : fuel;
    }

    public List<StageDefinition> getStages() {
        return stages;
    }

    public void setStages(List<StageDefinition> stages) {
        this.stages = stages == null
                ? new ArrayList<>()
                : new ArrayList<>(stages);
    }

    public List<QuestDefinition> getQuests() {
        return quests;
    }

    public void setQuests(List<QuestDefinition> quests) {
        this.quests = quests == null
                ? new ArrayList<>()
                : new ArrayList<>(quests);
    }

    public static class FuelConfig {
        private int initial;
        private int cap;
        private int secondsPerPoint;

        public int getInitial() {
            return initial;
        }

        public void setInitial(int initial) {
            this.initial = initial;
        }

        public int getCap() {
            return cap;
        }

        public void setCap(int cap) {
            this.cap = cap;
        }

        public int getSecondsPerPoint() {
            return secondsPerPoint;
        }

        public void setSecondsPerPoint(int secondsPerPoint) {
            this.secondsPerPoint = secondsPerPoint;
        }
    }

    public static class StageDefinition {
        private String id;
        private String chapterId;
        private int order;
        private String displayName;
        private String clientConfigPath;
        private String battleStageId;
        private List<String> prerequisiteStageIds = new ArrayList<>();
        private Map<String, StageModeDefinition> modes =
                new LinkedHashMap<>();

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public String getChapterId() {
            return chapterId;
        }

        public void setChapterId(String chapterId) {
            this.chapterId = chapterId;
        }

        public int getOrder() {
            return order;
        }

        public void setOrder(int order) {
            this.order = order;
        }

        public String getDisplayName() {
            return displayName;
        }

        public void setDisplayName(String displayName) {
            this.displayName = displayName;
        }

        public String getClientConfigPath() {
            return clientConfigPath;
        }

        public void setClientConfigPath(String clientConfigPath) {
            this.clientConfigPath = clientConfigPath;
        }

        public String getBattleStageId() {
            return battleStageId;
        }

        public void setBattleStageId(String battleStageId) {
            this.battleStageId = battleStageId;
        }

        public List<String> getPrerequisiteStageIds() {
            return prerequisiteStageIds;
        }

        public void setPrerequisiteStageIds(List<String> prerequisiteStageIds) {
            this.prerequisiteStageIds = prerequisiteStageIds == null
                    ? new ArrayList<>()
                    : new ArrayList<>(prerequisiteStageIds);
        }

        public Map<String, StageModeDefinition> getModes() {
            return modes;
        }

        public void setModes(Map<String, StageModeDefinition> modes) {
            this.modes = modes == null
                    ? new LinkedHashMap<>()
                    : new LinkedHashMap<>(modes);
        }
    }

    public static class StageModeDefinition {
        private String mode;
        private int fuelCost;
        private boolean requiresNormalClear;
        private RatingRuleSet ratingRules = new RatingRuleSet();
        private RewardBundle repeatReward = new RewardBundle();
        private Map<String, RewardBundle> ratingRewards =
                new LinkedHashMap<>();

        public String getMode() {
            return mode;
        }

        public void setMode(String mode) {
            this.mode = mode;
        }

        public int getFuelCost() {
            return fuelCost;
        }

        public void setFuelCost(int fuelCost) {
            this.fuelCost = fuelCost;
        }

        public boolean isRequiresNormalClear() {
            return requiresNormalClear;
        }

        public void setRequiresNormalClear(boolean requiresNormalClear) {
            this.requiresNormalClear = requiresNormalClear;
        }

        public RatingRuleSet getRatingRules() {
            return ratingRules;
        }

        public void setRatingRules(RatingRuleSet ratingRules) {
            this.ratingRules = ratingRules == null
                    ? new RatingRuleSet()
                    : ratingRules;
        }

        public RewardBundle getRepeatReward() {
            return repeatReward;
        }

        public void setRepeatReward(RewardBundle repeatReward) {
            this.repeatReward = repeatReward == null
                    ? new RewardBundle()
                    : repeatReward;
        }

        public Map<String, RewardBundle> getRatingRewards() {
            return ratingRewards;
        }

        public void setRatingRewards(
                Map<String, RewardBundle> ratingRewards
        ) {
            this.ratingRewards = ratingRewards == null
                    ? new LinkedHashMap<>()
                    : new LinkedHashMap<>(ratingRewards);
        }
    }

    public static class RatingRuleSet {
        private String ruleVersion;
        private List<RatingCondition> excellent = new ArrayList<>();
        private List<RatingCondition> perfect = new ArrayList<>();

        public String getRuleVersion() {
            return ruleVersion;
        }

        public void setRuleVersion(String ruleVersion) {
            this.ruleVersion = ruleVersion;
        }

        public List<RatingCondition> getExcellent() {
            return excellent;
        }

        public void setExcellent(List<RatingCondition> excellent) {
            this.excellent = excellent == null
                    ? new ArrayList<>()
                    : new ArrayList<>(excellent);
        }

        public List<RatingCondition> getPerfect() {
            return perfect;
        }

        public void setPerfect(List<RatingCondition> perfect) {
            this.perfect = perfect == null
                    ? new ArrayList<>()
                    : new ArrayList<>(perfect);
        }
    }

    public static class RatingCondition {
        private String type;
        private double value;

        public String getType() {
            return type;
        }

        public void setType(String type) {
            this.type = type;
        }

        public double getValue() {
            return value;
        }

        public void setValue(double value) {
            this.value = value;
        }
    }

    public static class RewardBundle {
        private long metal;
        private long crystal;
        private Map<String, Integer> items = new LinkedHashMap<>();
        private Map<String, Integer> chips = new LinkedHashMap<>();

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

        public Map<String, Integer> getItems() {
            return items;
        }

        public void setItems(Map<String, Integer> items) {
            this.items = items == null
                    ? new LinkedHashMap<>()
                    : new LinkedHashMap<>(items);
        }

        public Map<String, Integer> getChips() {
            return chips;
        }

        public void setChips(Map<String, Integer> chips) {
            this.chips = chips == null
                    ? new LinkedHashMap<>()
                    : new LinkedHashMap<>(chips);
        }

        @JsonIgnore
        public boolean isEmpty() {
            return metal == 0
                    && crystal == 0
                    && items.isEmpty()
                    && chips.isEmpty();
        }
    }

    public static class QuestDefinition {
        private String id;
        private String kind;
        private int order;
        private String title;
        private String summary;
        private List<QuestCondition> prerequisites = new ArrayList<>();
        private boolean autoAccept;
        private List<QuestStepDefinition> steps = new ArrayList<>();
        private RewardBundle reward = new RewardBundle();

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public String getKind() {
            return kind;
        }

        public void setKind(String kind) {
            this.kind = kind;
        }

        public int getOrder() {
            return order;
        }

        public void setOrder(int order) {
            this.order = order;
        }

        public String getTitle() {
            return title;
        }

        public void setTitle(String title) {
            this.title = title;
        }

        public String getSummary() {
            return summary;
        }

        public void setSummary(String summary) {
            this.summary = summary;
        }

        public List<QuestCondition> getPrerequisites() {
            return prerequisites;
        }

        public void setPrerequisites(List<QuestCondition> prerequisites) {
            this.prerequisites = prerequisites == null
                    ? new ArrayList<>()
                    : new ArrayList<>(prerequisites);
        }

        public boolean isAutoAccept() {
            return autoAccept;
        }

        public void setAutoAccept(boolean autoAccept) {
            this.autoAccept = autoAccept;
        }

        public List<QuestStepDefinition> getSteps() {
            return steps;
        }

        public void setSteps(List<QuestStepDefinition> steps) {
            this.steps = steps == null
                    ? new ArrayList<>()
                    : new ArrayList<>(steps);
        }

        public RewardBundle getReward() {
            return reward;
        }

        public void setReward(RewardBundle reward) {
            this.reward = reward == null ? new RewardBundle() : reward;
        }
    }

    public static class QuestCondition {
        private String type;
        private String targetId;
        private String stageId;
        private String mode;
        private String rating;

        public String getType() {
            return type;
        }

        public void setType(String type) {
            this.type = type;
        }

        public String getTargetId() {
            return targetId;
        }

        public void setTargetId(String targetId) {
            this.targetId = targetId;
        }

        public String getStageId() {
            return stageId;
        }

        public void setStageId(String stageId) {
            this.stageId = stageId;
        }

        public String getMode() {
            return mode;
        }

        public void setMode(String mode) {
            this.mode = mode;
        }

        public String getRating() {
            return rating;
        }

        public void setRating(String rating) {
            this.rating = rating;
        }
    }

    public static class QuestStepDefinition {
        private String id;
        private String title;
        private boolean optional;
        private QuestCondition objective = new QuestCondition();

        public String getId() {
            return id;
        }

        public void setId(String id) {
            this.id = id;
        }

        public String getTitle() {
            return title;
        }

        public void setTitle(String title) {
            this.title = title;
        }

        public boolean isOptional() {
            return optional;
        }

        public void setOptional(boolean optional) {
            this.optional = optional;
        }

        public QuestCondition getObjective() {
            return objective;
        }

        public void setObjective(QuestCondition objective) {
            this.objective = objective == null
                    ? new QuestCondition()
                    : objective;
        }
    }
}
