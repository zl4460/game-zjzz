package com.zjzz.server.manager;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.CampaignCatalog;
import com.zjzz.server.model.CampaignCatalog.QuestCondition;
import com.zjzz.server.model.CampaignCatalog.QuestDefinition;
import com.zjzz.server.model.CampaignCatalog.RatingCondition;
import com.zjzz.server.model.CampaignCatalog.RewardBundle;
import com.zjzz.server.model.CampaignCatalog.StageDefinition;
import com.zjzz.server.model.CampaignCatalog.StageModeDefinition;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class CampaignCatalogManager {

    public static final String MODE_NORMAL = "NORMAL";
    public static final String MODE_ELITE = "ELITE";
    public static final String RATING_CLEAR = "CLEAR";
    public static final String RATING_EXCELLENT = "EXCELLENT";
    public static final String RATING_PERFECT = "PERFECT";

    private static final Set<String> MODES =
            Set.of(MODE_NORMAL, MODE_ELITE);
    private static final Set<String> RATINGS =
            Set.of(RATING_CLEAR, RATING_EXCELLENT, RATING_PERFECT);
    private static final Set<String> CONDITION_TYPES = Set.of(
            "MAX_DURATION",
            "MIN_HP_RATIO",
            "BOSS_DEFEATED",
            "OPTIONAL_OBJECTIVE_RATIO",
            "NO_PROTECTED_TARGET_LOST"
    );
    private static final Set<String> OBJECTIVE_TYPES = Set.of(
            "CLEAR_STAGE_MODE",
            "ACHIEVE_STAGE_RATING"
    );
    private static final Set<String> QUEST_KINDS = Set.of(
            "MAIN",
            "SIDE",
            "FACTION",
            "CHARACTER",
            "WORLD_EVENT",
            "INVESTIGATION"
    );

    private final CampaignCatalog catalog;
    private final List<StageDefinition> stages;
    private final List<QuestDefinition> quests;
    private final Map<String, StageDefinition> stagesById =
            new LinkedHashMap<>();
    private final Map<String, QuestDefinition> questsById =
            new LinkedHashMap<>();

    public CampaignCatalogManager(ObjectMapper objectMapper) {
        try (InputStream input = new ClassPathResource(
                "content/campaign.p0.json"
        ).getInputStream()) {
            this.catalog = objectMapper.readValue(
                    input,
                    CampaignCatalog.class
            );
        } catch (IOException error) {
            throw new IllegalStateException("无法加载战役目录", error);
        }
        this.stages = new ArrayList<>(catalog.getStages());
        this.stages.sort(Comparator.comparingInt(StageDefinition::getOrder));
        this.quests = new ArrayList<>(catalog.getQuests());
        this.quests.sort(Comparator.comparingInt(QuestDefinition::getOrder));
        validate();
    }

    public CampaignCatalog catalog() {
        return catalog;
    }

    public List<StageDefinition> stages() {
        return List.copyOf(stages);
    }

    public List<QuestDefinition> quests() {
        return List.copyOf(quests);
    }

    public StageDefinition stage(String stageId) {
        return stageId == null ? null : stagesById.get(stageId);
    }

    public StageModeDefinition mode(
            String stageId,
            String modeValue
    ) {
        StageDefinition stage = stage(stageId);
        if (stage == null || modeValue == null) {
            return null;
        }
        return stage.getModes().get(modeValue);
    }

    public QuestDefinition quest(String questId) {
        return questId == null ? null : questsById.get(questId);
    }

    public RewardBundle reward(
            String stageId,
            String mode,
            String rating
    ) {
        StageModeDefinition definition = mode(stageId, mode);
        return definition == null
                ? new RewardBundle()
                : definition.getRatingRewards().get(rating);
    }

    private void validate() {
        if (!hasText(catalog.getVersion())) {
            throw new IllegalStateException("战役目录缺少版本");
        }
        CampaignCatalog.FuelConfig fuel = catalog.getFuel();
        if (fuel == null
                || fuel.getCap() <= 0
                || fuel.getInitial() < 0
                || fuel.getInitial() > fuel.getCap()
                || fuel.getSecondsPerPoint() <= 0) {
            throw new IllegalStateException("战役燃料配置无效");
        }
        if (stages.isEmpty()) {
            throw new IllegalStateException("战役目录至少需要一个关卡");
        }
        Set<String> battleStageIds = new HashSet<>();
        for (StageDefinition stage : stages) {
            validateStage(stage);
            if (stagesById.put(stage.getId(), stage) != null) {
                throw new IllegalStateException(
                        "战役关卡 ID 重复：" + stage.getId()
                );
            }
            if (!battleStageIds.add(stage.getBattleStageId())) {
                throw new IllegalStateException(
                        "战斗配置 ID 重复：" + stage.getBattleStageId()
                );
            }
        }
        validateStageGraph();
        for (QuestDefinition quest : quests) {
            validateQuest(quest);
            if (questsById.put(quest.getId(), quest) != null) {
                throw new IllegalStateException(
                        "任务 ID 重复：" + quest.getId()
                );
            }
        }
        validateQuestGraph();
    }

    private void validateStage(StageDefinition stage) {
        if (!hasText(stage.getId())
                || !hasText(stage.getChapterId())
                || !hasText(stage.getDisplayName())
                || !hasText(stage.getClientConfigPath())
                || !hasText(stage.getBattleStageId())
                || stage.getOrder() <= 0) {
            throw new IllegalStateException("战役关卡字段不完整");
        }
        for (String modeName : MODES) {
            StageModeDefinition mode = stage.getModes().get(modeName);
            if (mode == null
                    || !modeName.equals(mode.getMode())
                    || mode.getFuelCost() <= 0) {
                throw new IllegalStateException(
                        "关卡模式配置无效：" + stage.getId() + "/" + modeName
                );
            }
            if (!hasText(mode.getRatingRules().getRuleVersion())) {
                throw new IllegalStateException(
                        "评价规则缺少版本：" + stage.getId() + "/" + modeName
                );
            }
            validateConditions(mode.getRatingRules().getExcellent());
            validateConditions(mode.getRatingRules().getPerfect());
            validateReward(mode.getRepeatReward());
            for (String rating : RATINGS) {
                RewardBundle reward = mode.getRatingRewards().get(rating);
                if (reward == null) {
                    throw new IllegalStateException(
                            "缺少评价奖励："
                                    + stage.getId()
                                    + "/"
                                    + modeName
                                    + "/"
                                    + rating
                    );
                }
                validateReward(reward);
            }
        }
        if (stage.getModes().containsKey(MODE_ELITE)
                && !stage.getModes().get(MODE_ELITE)
                .isRequiresNormalClear()) {
            throw new IllegalStateException(
                    "精英模式必须要求先普通通关：" + stage.getId()
            );
        }
        requireUnique(stage.getPrerequisiteStageIds(), "关卡前置");
    }

    private void validateConditions(List<RatingCondition> conditions) {
        if (conditions == null) {
            throw new IllegalStateException("评价条件不能为空");
        }
        for (RatingCondition condition : conditions) {
            if (condition == null
                    || !CONDITION_TYPES.contains(condition.getType())) {
                throw new IllegalStateException("未知评价条件");
            }
            if ("MIN_HP_RATIO".equals(condition.getType())
                    && (condition.getValue() < 0
                    || condition.getValue() > 1)) {
                throw new IllegalStateException("生命比例条件超出范围");
            }
            if ("OPTIONAL_OBJECTIVE_RATIO".equals(condition.getType())
                    && (condition.getValue() < 0
                    || condition.getValue() > 1)) {
                throw new IllegalStateException("可选目标比例条件超出范围");
            }
        }
    }

    private void validateReward(RewardBundle reward) {
        if (reward == null
                || reward.getMetal() < 0
                || reward.getCrystal() < 0) {
            throw new IllegalStateException("奖励资源不能为负数");
        }
        validatePositiveEntries(reward.getItems(), "奖励物品");
        validatePositiveEntries(reward.getChips(), "奖励芯片");
        for (String chipId : reward.getChips().keySet()) {
            if (LoadoutRules.chip(chipId) == null) {
                throw new IllegalStateException(
                        "奖励引用了不存在的芯片：" + chipId
                );
            }
        }
    }

    private void validatePositiveEntries(
            Map<String, Integer> entries,
            String label
    ) {
        for (Map.Entry<String, Integer> entry : entries.entrySet()) {
            if (!hasText(entry.getKey())
                    || entry.getValue() == null
                    || entry.getValue() <= 0) {
                throw new IllegalStateException(label + "配置无效");
            }
        }
    }

    private void validateStageGraph() {
        Map<String, Integer> states = new HashMap<>();
        for (StageDefinition stage : stages) {
            visitStage(stage.getId(), states);
        }
    }

    private void visitStage(String stageId, Map<String, Integer> states) {
        Integer state = states.get(stageId);
        if (Integer.valueOf(1).equals(state)) {
            throw new IllegalStateException("关卡前置存在循环：" + stageId);
        }
        if (Integer.valueOf(2).equals(state)) {
            return;
        }
        states.put(stageId, 1);
        StageDefinition stage = stagesById.get(stageId);
        if (stage == null) {
            throw new IllegalStateException("引用了不存在的关卡：" + stageId);
        }
        for (String prerequisite : stage.getPrerequisiteStageIds()) {
            if (!stagesById.containsKey(prerequisite)) {
                throw new IllegalStateException(
                        "关卡引用了不存在的前置：" + prerequisite
                );
            }
            visitStage(prerequisite, states);
        }
        states.put(stageId, 2);
    }

    private void validateQuest(QuestDefinition quest) {
        if (!hasText(quest.getId())
                || !hasText(quest.getKind())
                || !QUEST_KINDS.contains(quest.getKind())
                || !hasText(quest.getTitle())
                || quest.getOrder() <= 0
                || quest.getSteps().isEmpty()) {
            throw new IllegalStateException("任务配置不完整");
        }
        validateReward(quest.getReward());
        Set<String> stepIds = new HashSet<>();
        boolean hasRequiredStep = false;
        for (CampaignCatalog.QuestStepDefinition step : quest.getSteps()) {
            if (step == null
                    || !hasText(step.getId())
                    || !hasText(step.getTitle())
                    || !stepIds.add(step.getId())) {
                throw new IllegalStateException(
                        "任务步骤配置无效：" + quest.getId()
                );
            }
            if (!step.isOptional()) {
                hasRequiredStep = true;
            }
            QuestCondition objective = step.getObjective();
            if (objective == null
                    || !OBJECTIVE_TYPES.contains(objective.getType())
                    || stagesById.get(objective.getStageId()) == null
                    || !MODES.contains(objective.getMode())) {
                throw new IllegalStateException(
                        "任务目标配置无效：" + step.getId()
                );
            }
            if ("ACHIEVE_STAGE_RATING".equals(objective.getType())
                    && !RATINGS.contains(objective.getRating())) {
                throw new IllegalStateException(
                        "任务评价目标无效：" + step.getId()
                );
            }
        }
        if (!hasRequiredStep) {
            throw new IllegalStateException(
                    "任务至少需要一个必做步骤：" + quest.getId()
            );
        }
        for (QuestCondition condition : quest.getPrerequisites()) {
            if (condition == null
                    || !"QUEST_COMPLETED".equals(condition.getType())
                    || !hasText(condition.getTargetId())) {
                throw new IllegalStateException(
                        "任务前置配置无效：" + quest.getId()
                );
            }
        }
    }

    private void validateQuestGraph() {
        Map<String, Integer> states = new HashMap<>();
        for (QuestDefinition quest : quests) {
            visitQuest(quest.getId(), states);
        }
    }

    private void visitQuest(String questId, Map<String, Integer> states) {
        Integer state = states.get(questId);
        if (Integer.valueOf(1).equals(state)) {
            throw new IllegalStateException("任务前置存在循环：" + questId);
        }
        if (Integer.valueOf(2).equals(state)) {
            return;
        }
        states.put(questId, 1);
        QuestDefinition quest = questsById.get(questId);
        if (quest == null) {
            throw new IllegalStateException("引用了不存在的任务：" + questId);
        }
        for (QuestCondition condition : quest.getPrerequisites()) {
            if (!questsById.containsKey(condition.getTargetId())) {
                throw new IllegalStateException(
                        "任务引用了不存在的前置：" + condition.getTargetId()
                );
            }
            visitQuest(condition.getTargetId(), states);
        }
        states.put(questId, 2);
    }

    private static void requireUnique(List<String> values, String label) {
        Set<String> seen = new HashSet<>();
        for (String value : values) {
            if (!hasText(value) || !seen.add(value)) {
                throw new IllegalStateException(label + "配置重复或为空");
            }
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
