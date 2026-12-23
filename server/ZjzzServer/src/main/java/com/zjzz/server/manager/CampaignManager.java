package com.zjzz.server.manager;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.CampaignBattleSettleRequest;
import com.zjzz.server.model.CampaignBattleSettleResponse;
import com.zjzz.server.model.CampaignBattleStartRequest;
import com.zjzz.server.model.CampaignBattleStartResponse;
import com.zjzz.server.model.CampaignCatalog;
import com.zjzz.server.model.CampaignCatalog.QuestCondition;
import com.zjzz.server.model.CampaignCatalog.QuestDefinition;
import com.zjzz.server.model.CampaignCatalog.QuestStepDefinition;
import com.zjzz.server.model.CampaignCatalog.RewardBundle;
import com.zjzz.server.model.CampaignCatalog.StageDefinition;
import com.zjzz.server.model.CampaignCatalog.StageModeDefinition;
import com.zjzz.server.model.CampaignClaimResponse;
import com.zjzz.server.model.CampaignOverviewResponse;
import com.zjzz.server.model.CampaignOverviewResponse.FuelView;
import com.zjzz.server.model.CampaignOverviewResponse.ModeView;
import com.zjzz.server.model.CampaignOverviewResponse.QuestStepView;
import com.zjzz.server.model.CampaignOverviewResponse.QuestView;
import com.zjzz.server.model.CampaignOverviewResponse.StageView;
import com.zjzz.server.repository.BattleRepository;
import com.zjzz.server.repository.CampaignRepository;
import com.zjzz.server.repository.CampaignRepository.BattleBinding;
import com.zjzz.server.repository.CampaignRepository.FuelRow;
import com.zjzz.server.repository.CampaignRepository.QuestStateRow;
import com.zjzz.server.repository.CampaignRepository.QuestStepStateRow;
import com.zjzz.server.repository.CampaignRepository.RewardClaimRow;
import com.zjzz.server.repository.CampaignRepository.StageProgressRow;
import com.zjzz.server.repository.ItemInventoryRepository;
import com.zjzz.server.repository.LoadoutRepository;
import com.zjzz.server.repository.PlayerRepository;
import com.zjzz.server.repository.WalletRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class CampaignManager {

    public static final String RULES_VERSION = "campaign-v1";

    private static final String QUEST_AVAILABLE = "AVAILABLE";
    private static final String QUEST_ACTIVE = "ACTIVE";
    private static final String QUEST_COMPLETED = "COMPLETED";
    private static final String QUEST_LOCKED = "LOCKED";
    private static final String STEP_ACTIVE = "ACTIVE";
    private static final String STEP_COMPLETED = "COMPLETED";
    private static final String STEP_LOCKED = "LOCKED";
    private static final String REWARD_LOCKED = "LOCKED";
    private static final String REWARD_AVAILABLE = "AVAILABLE";
    private static final String REWARD_CLAIMED = "CLAIMED";
    private static final List<String> RATING_ORDER = List.of(
            CampaignCatalogManager.RATING_CLEAR,
            CampaignCatalogManager.RATING_EXCELLENT,
            CampaignCatalogManager.RATING_PERFECT
    );

    private final CampaignCatalogManager catalogManager;
    private final CampaignRepository campaign;
    private final BattleRepository battles;
    private final LoadoutManager loadouts;
    private final LoadoutRepository loadoutRepository;
    private final PlayerRepository players;
    private final WalletRepository wallets;
    private final ItemInventoryRepository items;
    private final ProgressManager progress;
    private final ObjectMapper objectMapper;
    private final SecureRandom random = new SecureRandom();
    private final long settlementWindowSeconds;

    public CampaignManager(
            CampaignCatalogManager catalogManager,
            CampaignRepository campaign,
            BattleRepository battles,
            LoadoutManager loadouts,
            LoadoutRepository loadoutRepository,
            PlayerRepository players,
            WalletRepository wallets,
            ItemInventoryRepository items,
            ProgressManager progress,
            ObjectMapper objectMapper,
            @Value("${app.battle.settlement-window-seconds}") long settlementWindowSeconds
    ) {
        if (settlementWindowSeconds <= 0) {
            throw new IllegalStateException("战斗结算有效期必须大于 0");
        }
        this.catalogManager = catalogManager;
        this.campaign = campaign;
        this.battles = battles;
        this.loadouts = loadouts;
        this.loadoutRepository = loadoutRepository;
        this.players = players;
        this.wallets = wallets;
        this.items = items;
        this.progress = progress;
        this.objectMapper = objectMapper;
        this.settlementWindowSeconds = settlementWindowSeconds;
    }

    @Transactional
    public CampaignOverviewResponse overview(long playerId) {
        requirePlayer(playerId);
        campaign.lockPlayer(playerId);
        CampaignRules.FuelRecovery currentFuel = ensureFuel(playerId);
        QuestReconcileResult questResult = reconcileQuests(playerId);
        Map<String, StageProgressRow> stageProgress =
                progressMap(playerId);
        return new CampaignOverviewResponse(
                catalogManager.catalog(),
                playerId,
                fuelView(currentFuel),
                stageViews(playerId, stageProgress),
                questResult.views
        );
    }

    @Transactional
    public CampaignBattleStartResponse startBattle(
            long playerId,
            String stageId,
            CampaignBattleStartRequest request
    ) {
        requireCampaignVersion(request == null
                ? null
                : request.getCampaignVersion());
        if (request == null || request.getBlueprintId() <= 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_BATTLE_REQUEST_INVALID",
                    "开战请求缺少合法蓝图"
            );
        }
        String modeValue = normalizeMode(request.getMode());
        StageDefinition stage = requireStage(stageId);
        StageModeDefinition mode = catalogManager.mode(stageId, modeValue);
        if (mode == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_MODE_INVALID",
                    "关卡模式必须是 NORMAL 或 ELITE"
            );
        }
        campaign.lockPlayer(playerId);
        Map<String, StageProgressRow> before = progressMap(playerId);
        String lockReason = modeLockReason(stage, mode, before);
        if (lockReason != null) {
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("stageId", stageId);
            details.put("mode", modeValue);
            details.put("reason", lockReason);
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_STAGE_LOCKED",
                    lockReason,
                    details
            );
        }

        loadouts.requireConfigVersion(request.getConfigVersion());
        LoadoutManager.LoadoutBattleContext context =
                loadouts.loadForBattle(playerId);
        if (request.getBlueprintId() != context.getBlueprint().getId()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_BLUEPRINT_CHANGED",
                    "开战蓝图已被替换，请刷新机库状态"
            );
        }

        ensureFuel(playerId);
        FuelRow fuelRow = campaign.lockFuel(playerId);
        if (fuelRow == null) {
            throw new IllegalStateException("燃料账户创建失败");
        }
        Instant now = Instant.now();
        CampaignRules.FuelRecovery recovered = CampaignRules.recover(
                fuelRow.getFuel(),
                fuelRow.getRecoveryAnchorAt(),
                catalogManager.catalog().getFuel(),
                now
        );
        if (recovered.getFuel() < mode.getFuelCost()) {
            int missing = mode.getFuelCost() - recovered.getFuel();
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("required", mode.getFuelCost());
            details.put("current", recovered.getFuel());
            details.put(
                    "secondsToNextPoint",
                    recovered.getSecondsToNextPoint()
            );
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_FUEL_INSUFFICIENT",
                    "燃料不足，还差 " + missing + " 点",
                    details
            );
        }
        int fuelAfter = recovered.getFuel() - mode.getFuelCost();
        if (!campaign.saveFuel(
                playerId,
                fuelAfter,
                recovered.getRecoveryAnchorAt(),
                fuelRow.getVersion()
        )) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_FUEL_CONFLICT",
                    "燃料状态已变化，请刷新后重试"
            );
        }

        String battleId = UUID.randomUUID().toString();
        long seed = random.nextLong() & Long.MAX_VALUE;
        String loadoutVersion = context.getBlueprint().getConfigVersion();
        battles.create(
                battleId,
                playerId,
                stage.getBattleStageId(),
                seed,
                loadoutVersion,
                RULES_VERSION,
                battleSnapshot(context, stage, modeValue),
                now
        );
        campaign.createBattleBinding(
                battleId,
                playerId,
                stage.getId(),
                modeValue,
                stage.getBattleStageId(),
                mode.getRatingRules().getRuleVersion(),
                mode.getFuelCost()
        );
        return new CampaignBattleStartResponse(
                battleId,
                stage.getId(),
                stage.getBattleStageId(),
                modeValue,
                mode.getFuelCost(),
                fuelAfter,
                catalogManager.catalog().getVersion(),
                loadoutVersion,
                RULES_VERSION,
                seed,
                now.plusSeconds(settlementWindowSeconds)
        );
    }

    @Transactional
    public CampaignBattleSettleResponse settleBattle(
            long playerId,
            String battleId,
            CampaignBattleSettleRequest request
    ) {
        campaign.lockPlayer(playerId);
        BattleRepository.StoredBattle battle = battles.findForUpdate(
                playerId,
                battleId
        );
        if (battle == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "BATTLE_NOT_FOUND",
                    "战斗不存在或不属于当前玩家"
            );
        }
        if (!RULES_VERSION.equals(battle.getRulesVersion())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_BATTLE_NOT_FOUND",
                    "战斗不属于当前战役规则"
            );
        }
        if ("SETTLED".equals(battle.getStatus())) {
            return readSettlement(battle.getResultJson());
        }
        if ("EXPIRED".equals(battle.getStatus())
                || battle.getStartedAt()
                .plusSeconds(settlementWindowSeconds)
                .isBefore(Instant.now())) {
            battles.expire(playerId, battleId);
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BATTLE_EXPIRED",
                    "战斗已超过结算有效期"
            );
        }
        BattleBinding binding = campaign.findBattleBinding(
                playerId,
                battleId
        );
        if (binding == null) {
            throw new IllegalStateException("战役战斗缺少关卡绑定");
        }
        StageDefinition stage = requireStage(binding.getStageId());
        StageModeDefinition mode = catalogManager.mode(
                stage.getId(),
                binding.getMode()
        );
        if (mode == null) {
            throw new IllegalStateException("战役战斗绑定了不存在的模式");
        }
        validateSettleRequest(request);
        String result = request.getResult().trim().toUpperCase();
        boolean victory = "VICTORY".equals(result);
        Instant now = Instant.now();
        Map<String, StageProgressRow> before = progressMap(playerId);
        String key = progressKey(stage.getId(), binding.getMode());
        StageProgressRow previous = before.get(key);
        String previousRating = previous == null
                ? null
                : previous.getBestRating();
        String rating = campaignRulesRating(
                mode,
                victory,
                request
        );
        StageProgressRow updated = updatedProgress(
                stage.getId(),
                binding.getMode(),
                previous,
                result,
                rating,
                request.getDurationMs()
        );
        campaign.saveStageProgress(playerId, updated);

        RewardBundle repeatReward = new RewardBundle();
        List<String> newlyAvailable = new ArrayList<>();
        List<String> completedQuestIds = List.of();
        List<QuestView> questViews;
        if (victory) {
            repeatReward = mode.getRepeatReward();
            RewardClaimRow repeatClaim = grantReward(
                    playerId,
                    "REPEAT:" + battleId,
                    "REPEAT",
                    stage.getId(),
                    binding.getMode(),
                    rating,
                    repeatReward,
                    now
            );
            if (repeatClaim == null) {
                throw new IllegalStateException("重复关卡奖励未能写入");
            }
            newlyAvailable = newlyAvailableRatings(
                    playerId,
                    stage.getId(),
                    binding.getMode(),
                    previousRating,
                    rating
            );
            QuestReconcileResult questResult = reconcileQuests(playerId);
            completedQuestIds = questResult.completedQuestIds;
            questViews = questResult.views;
        } else {
            questViews = currentQuestViews(playerId);
        }
        progress.recordBattle(
                playerId,
                binding.getBattleStageId(),
                result,
                request.getDurationMs()
        );

        CampaignBattleSettleResponse response =
                new CampaignBattleSettleResponse(
                        battleId,
                        result,
                        rating,
                        repeatReward,
                        newlyAvailable,
                        completedQuestIds,
                        questViews,
                        now
                );
        battles.settle(
                playerId,
                battleId,
                writeJson(response),
                now
        );
        return response;
    }

    @Transactional
    public CampaignClaimResponse claimRatingReward(
            long playerId,
            String stageId,
            String modeValue,
            String ratingValue
    ) {
        requirePlayer(playerId);
        StageDefinition stage = requireStage(stageId);
        String modeName = normalizeMode(modeValue);
        StageModeDefinition mode = catalogManager.mode(
                stage.getId(),
                modeName
        );
        if (mode == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_MODE_INVALID",
                    "关卡模式必须是 NORMAL 或 ELITE"
            );
        }
        String rating = normalizeRating(ratingValue);
        RewardBundle reward = mode.getRatingRewards().get(rating);
        if (reward == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "CAMPAIGN_RATING_REWARD_NOT_FOUND",
                    "评价奖励不存在"
            );
        }
        campaign.lockPlayer(playerId);
        StageProgressRow progress = progressMap(playerId).get(
                progressKey(stage.getId(), modeName)
        );
        if (progress == null
                || CampaignRules.ratingRank(progress.getBestRating())
                < CampaignRules.ratingRank(rating)) {
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("requiredRating", rating);
            details.put(
                    "bestRating",
                    progress == null ? null : progress.getBestRating()
            );
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_RATING_NOT_ACHIEVED",
                    "尚未达成该通关评价",
                    details
            );
        }
        String rewardKey = ratingRewardKey(stage.getId(), modeName, rating);
        RewardClaimRow existing = campaign.findRewardClaim(
                playerId,
                rewardKey
        );
        if (existing != null) {
            return new CampaignClaimResponse(
                    stage.getId(),
                    modeName,
                    rating,
                    true,
                    readReward(existing.getRewardJson()),
                    existing.getClaimedAt()
            );
        }
        RewardClaimRow claim = grantReward(
                playerId,
                rewardKey,
                "RATING",
                stage.getId(),
                modeName,
                rating,
                reward,
                Instant.now()
        );
        if (claim == null) {
            throw new IllegalStateException("评价奖励未能写入");
        }
        return new CampaignClaimResponse(
                stage.getId(),
                modeName,
                rating,
                false,
                reward,
                claim.getClaimedAt()
        );
    }

    @Transactional
    public QuestView acceptQuest(long playerId, String questId) {
        requirePlayer(playerId);
        if (catalogManager.quest(questId) == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "CAMPAIGN_QUEST_NOT_FOUND",
                    "战役任务不存在"
            );
        }
        campaign.lockPlayer(playerId);
        reconcileQuests(playerId);
        Map<String, QuestStateRow> states =
                campaign.loadQuestStates(playerId);
        QuestStateRow state = states.get(questId);
        if (state == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_QUEST_LOCKED",
                    "任务前置尚未完成"
            );
        }
        if (QUEST_AVAILABLE.equals(state.getStatus())) {
            campaign.saveQuestState(
                    playerId,
                    questId,
                    QUEST_ACTIVE,
                    Instant.now(),
                    null
            );
            reconcileQuests(playerId);
        }
        return currentQuestViews(playerId).stream()
                .filter(view -> questId.equals(view.getId()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "任务接取后未找到任务视图"
                ));
    }

    private CampaignRules.FuelRecovery ensureFuel(long playerId) {
        Instant now = Instant.now();
        CampaignCatalog.FuelConfig config =
                catalogManager.catalog().getFuel();
        campaign.ensureFuel(playerId, config.getInitial(), now);
        FuelRow row = campaign.lockFuel(playerId);
        if (row == null) {
            throw new IllegalStateException("燃料账户创建失败");
        }
        CampaignRules.FuelRecovery recovery = CampaignRules.recover(
                row.getFuel(),
                row.getRecoveryAnchorAt(),
                config,
                now
        );
        boolean fuelChanged = recovery.getFuel() != row.getFuel();
        boolean anchorChanged = !recovery.isFull()
                && !recovery.getRecoveryAnchorAt()
                .equals(row.getRecoveryAnchorAt());
        if (fuelChanged || anchorChanged) {
            if (!campaign.saveFuel(
                    playerId,
                    recovery.getFuel(),
                    recovery.getRecoveryAnchorAt(),
                    row.getVersion()
            )) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "CAMPAIGN_FUEL_CONFLICT",
                        "燃料状态已变化，请刷新后重试"
                );
            }
        }
        return recovery;
    }

    private FuelView fuelView(CampaignRules.FuelRecovery recovery) {
        CampaignCatalog.FuelConfig config =
                catalogManager.catalog().getFuel();
        return new FuelView(
                recovery.getFuel(),
                config.getCap(),
                recovery.getSecondsToNextPoint(),
                recovery.isFull(),
                recovery.getRecoveryAnchorAt(),
                recovery.getFullAt()
        );
    }

    private List<StageView> stageViews(
            long playerId,
            Map<String, StageProgressRow> progress
    ) {
        List<StageView> views = new ArrayList<>();
        for (StageDefinition stage : catalogManager.stages()) {
            List<ModeView> modes = new ArrayList<>();
            for (String modeName : List.of(
                    CampaignCatalogManager.MODE_NORMAL,
                    CampaignCatalogManager.MODE_ELITE
            )) {
                StageModeDefinition mode = stage.getModes().get(modeName);
                StageProgressRow row = progress.get(
                        progressKey(stage.getId(), modeName)
                );
                String lockReason = modeLockReason(
                        stage,
                        mode,
                        progress
                );
                modes.add(new ModeView(
                        modeName,
                        lockReason == null,
                        lockReason,
                        mode.getFuelCost(),
                        row == null ? 0 : row.getAttempts(),
                        row == null ? 0 : row.getCompletions(),
                        row == null ? null : row.getBestRating(),
                        row == null ? null : row.getBestDurationMs(),
                        ratingRewardStates(
                                playerId,
                                stage,
                                modeName,
                                row
                        )
                ));
            }
            views.add(new StageView(
                    stage.getId(),
                    stage.getChapterId(),
                    stage.getOrder(),
                    stage.getDisplayName(),
                    stage.getClientConfigPath(),
                    stage.getBattleStageId(),
                    stage.getPrerequisiteStageIds(),
                    modes
            ));
        }
        return views;
    }

    private Map<String, String> ratingRewardStates(
            long playerId,
            StageDefinition stage,
            String mode,
            StageProgressRow progress
    ) {
        Map<String, String> result = new LinkedHashMap<>();
        for (String rating : RATING_ORDER) {
            String state;
            if (progress == null
                    || CampaignRules.ratingRank(progress.getBestRating())
                    < CampaignRules.ratingRank(rating)) {
                state = REWARD_LOCKED;
            } else if (campaign.findRewardClaim(
                    playerId,
                    ratingRewardKey(
                            stage.getId(),
                            mode,
                            rating
                    )
            ) != null) {
                state = REWARD_CLAIMED;
            } else {
                state = REWARD_AVAILABLE;
            }
            result.put(rating, state);
        }
        return result;
    }

    private String modeLockReason(
            StageDefinition stage,
            StageModeDefinition mode,
            Map<String, StageProgressRow> progress
    ) {
        for (String prerequisiteId : stage.getPrerequisiteStageIds()) {
            StageProgressRow prerequisite = progress.get(
                    progressKey(
                            prerequisiteId,
                            CampaignCatalogManager.MODE_NORMAL
                    )
            );
            if (prerequisite == null
                    || prerequisite.getCompletions() <= 0) {
                StageDefinition required = catalogManager.stage(
                        prerequisiteId
                );
                return "先普通通关"
                        + (required == null
                        ? prerequisiteId
                        : required.getDisplayName());
            }
        }
        if (mode.isRequiresNormalClear()) {
            StageProgressRow normal = progress.get(
                    progressKey(
                            stage.getId(),
                            CampaignCatalogManager.MODE_NORMAL
                    )
            );
            if (normal == null || normal.getCompletions() <= 0) {
                return "先普通通关本章节";
            }
        }
        return null;
    }

    private List<String> newlyAvailableRatings(
            long playerId,
            String stageId,
            String mode,
            String previousRating,
            String newRating
    ) {
        List<String> result = new ArrayList<>();
        for (String rating : RATING_ORDER) {
            int rank = CampaignRules.ratingRank(rating);
            if (rank <= CampaignRules.ratingRank(previousRating)
                    || rank > CampaignRules.ratingRank(newRating)) {
                continue;
            }
            if (campaign.findRewardClaim(
                    playerId,
                    ratingRewardKey(stageId, mode, rating)
            ) == null) {
                result.add(rating);
            }
        }
        return result;
    }

    private QuestReconcileResult reconcileQuests(long playerId) {
        Map<String, StageProgressRow> stageProgress =
                progressMap(playerId);
        Map<String, QuestStateRow> questStates =
                campaign.loadQuestStates(playerId);
        Map<String, Map<String, QuestStepStateRow>> stepStates =
                campaign.loadQuestStepStates(playerId);
        Set<String> completedNow = new LinkedHashSet<>();
        Instant now = Instant.now();
        boolean changed;
        int iterations = 0;
        do {
            changed = false;
            iterations += 1;
            for (QuestDefinition quest : catalogManager.quests()) {
                QuestStateRow state = questStates.get(quest.getId());
                if (state != null
                        && QUEST_COMPLETED.equals(state.getStatus())) {
                    continue;
                }
                if (state == null) {
                    if (!prerequisitesMet(
                            quest,
                            stageProgress,
                            questStates
                    )) {
                        continue;
                    }
                    String status = quest.isAutoAccept()
                            ? QUEST_ACTIVE
                            : QUEST_AVAILABLE;
                    state = new QuestStateRow(
                            quest.getId(),
                            status,
                            quest.isAutoAccept() ? now : null,
                            null
                    );
                    questStates.put(quest.getId(), state);
                    campaign.saveQuestState(
                            playerId,
                            quest.getId(),
                            status,
                            state.getAcceptedAt(),
                            null
                    );
                    changed = true;
                }
                if (!QUEST_ACTIVE.equals(state.getStatus())) {
                    continue;
                }
                evaluateQuestSteps(
                        playerId,
                        quest,
                        stageProgress,
                        stepStates,
                        now
                );
                if (requiredStepsCompleted(quest, stepStates)) {
                    campaign.saveQuestState(
                            playerId,
                            quest.getId(),
                            QUEST_COMPLETED,
                            state.getAcceptedAt(),
                            now
                    );
                    questStates.put(
                            quest.getId(),
                            new QuestStateRow(
                                    quest.getId(),
                                    QUEST_COMPLETED,
                                    state.getAcceptedAt(),
                                    now
                            )
                    );
                    grantReward(
                            playerId,
                            "QUEST:" + quest.getId(),
                            "QUEST",
                            null,
                            null,
                            null,
                            quest.getReward(),
                            now
                    );
                    completedNow.add(quest.getId());
                    changed = true;
                }
            }
            if (iterations > catalogManager.quests().size() + 2) {
                throw new IllegalStateException("任务状态机出现异常循环");
            }
        } while (changed);
        List<QuestView> views = questViews(
                questStates,
                stepStates
        );
        return new QuestReconcileResult(
                views,
                List.copyOf(completedNow)
        );
    }

    private void evaluateQuestSteps(
            long playerId,
            QuestDefinition quest,
            Map<String, StageProgressRow> progress,
            Map<String, Map<String, QuestStepStateRow>> stepStates,
            Instant now
    ) {
        Map<String, QuestStepStateRow> states = stepStates.computeIfAbsent(
                quest.getId(),
                ignored -> new LinkedHashMap<>()
        );
        for (QuestStepDefinition step : quest.getSteps()) {
            QuestStepStateRow existing = states.get(step.getId());
            if (existing != null
                    && STEP_COMPLETED.equals(existing.getStatus())) {
                continue;
            }
            if (!objectiveMet(step.getObjective(), progress)) {
                if (existing == null) {
                    campaign.saveQuestStepState(
                            playerId,
                            quest.getId(),
                            step.getId(),
                            STEP_ACTIVE,
                            null
                    );
                    states.put(
                            step.getId(),
                            new QuestStepStateRow(
                                    quest.getId(),
                                    step.getId(),
                                    STEP_ACTIVE,
                                    null
                            )
                    );
                }
                continue;
            }
            campaign.saveQuestStepState(
                    playerId,
                    quest.getId(),
                    step.getId(),
                    STEP_COMPLETED,
                    now
            );
            states.put(
                    step.getId(),
                    new QuestStepStateRow(
                            quest.getId(),
                            step.getId(),
                            STEP_COMPLETED,
                            now
                    )
            );
        }
    }

    private boolean prerequisitesMet(
            QuestDefinition quest,
            Map<String, StageProgressRow> progress,
            Map<String, QuestStateRow> questStates
    ) {
        for (QuestCondition condition : quest.getPrerequisites()) {
            if ("QUEST_COMPLETED".equals(condition.getType())) {
                QuestStateRow state = questStates.get(
                        condition.getTargetId()
                );
                if (state == null
                        || !QUEST_COMPLETED.equals(state.getStatus())) {
                    return false;
                }
            } else {
                return false;
            }
        }
        return true;
    }

    private boolean objectiveMet(
            QuestCondition objective,
            Map<String, StageProgressRow> progress
    ) {
        StageProgressRow row = progress.get(progressKey(
                objective.getStageId(),
                objective.getMode()
        ));
        if (row == null) {
            return false;
        }
        if ("CLEAR_STAGE_MODE".equals(objective.getType())) {
            return row.getCompletions() > 0;
        }
        if ("ACHIEVE_STAGE_RATING".equals(objective.getType())) {
            return CampaignRules.ratingRank(row.getBestRating())
                    >= CampaignRules.ratingRank(objective.getRating());
        }
        return false;
    }

    private boolean requiredStepsCompleted(
            QuestDefinition quest,
            Map<String, Map<String, QuestStepStateRow>> states
    ) {
        Map<String, QuestStepStateRow> questSteps =
                states.getOrDefault(quest.getId(), Map.of());
        for (QuestStepDefinition step : quest.getSteps()) {
            if (step.isOptional()) {
                continue;
            }
            QuestStepStateRow state = questSteps.get(step.getId());
            if (state == null
                    || !STEP_COMPLETED.equals(state.getStatus())) {
                return false;
            }
        }
        return true;
    }

    private List<QuestView> currentQuestViews(long playerId) {
        return questViews(
                campaign.loadQuestStates(playerId),
                campaign.loadQuestStepStates(playerId)
        );
    }

    private List<QuestView> questViews(
            Map<String, QuestStateRow> questStates,
            Map<String, Map<String, QuestStepStateRow>> stepStates
    ) {
        List<QuestView> result = new ArrayList<>();
        for (QuestDefinition quest : catalogManager.quests()) {
            QuestStateRow state = questStates.get(quest.getId());
            String status = state == null
                    ? QUEST_LOCKED
                    : state.getStatus();
            Map<String, QuestStepStateRow> states =
                    stepStates.getOrDefault(
                            quest.getId(),
                            Map.of()
                    );
            List<QuestStepView> steps = new ArrayList<>();
            for (QuestStepDefinition step : quest.getSteps()) {
                QuestStepStateRow stepState = states.get(step.getId());
                String stepStatus;
                if (stepState != null) {
                    stepStatus = stepState.getStatus();
                } else if (QUEST_ACTIVE.equals(status)) {
                    stepStatus = STEP_ACTIVE;
                } else {
                    stepStatus = STEP_LOCKED;
                }
                steps.add(new QuestStepView(
                        step.getId(),
                        step.getTitle(),
                        step.isOptional(),
                        stepStatus
                ));
            }
            result.add(new QuestView(
                    quest.getId(),
                    quest.getKind(),
                    quest.getTitle(),
                    quest.getSummary(),
                    status,
                    steps
            ));
        }
        return result;
    }

    private RewardClaimRow grantReward(
            long playerId,
            String rewardKey,
            String rewardType,
            String stageId,
            String mode,
            String rating,
            RewardBundle reward,
            Instant claimedAt
    ) {
        RewardClaimRow existing = campaign.findRewardClaim(
                playerId,
                rewardKey
        );
        if (existing != null) {
            return existing;
        }
        if (reward == null || reward.isEmpty()) {
            return null;
        }
        RewardClaimRow claim = campaign.insertRewardClaim(
                playerId,
                rewardKey,
                rewardType,
                stageId,
                mode,
                rating,
                writeJson(reward),
                claimedAt
        );
        if (claim == null || !claim.getRewardJson()
                .equals(writeJson(reward))) {
            return claim;
        }
        if (reward.getMetal() > 0 || reward.getCrystal() > 0) {
            wallets.credit(
                    playerId,
                    reward.getMetal(),
                    reward.getCrystal()
            );
            PlayerRepository.WalletSnapshot wallet =
                    players.loadWallet(playerId);
            if (reward.getMetal() > 0) {
                wallets.addLedger(
                        playerId,
                        "METAL",
                        reward.getMetal(),
                        wallet.getMetal(),
                        "CAMPAIGN_" + rewardType + "_REWARD",
                        "CAMPAIGN",
                        rewardKey
                );
            }
            if (reward.getCrystal() > 0) {
                wallets.addLedger(
                        playerId,
                        "CRYSTAL",
                        reward.getCrystal(),
                        wallet.getCrystal(),
                        "CAMPAIGN_" + rewardType + "_REWARD",
                        "CAMPAIGN",
                        rewardKey
                );
            }
        }
        for (Map.Entry<String, Integer> entry
                : reward.getItems().entrySet()) {
            items.credit(playerId, entry.getKey(), entry.getValue());
            wallets.addLedger(
                    playerId,
                    entry.getKey(),
                    entry.getValue(),
                    items.quantity(playerId, entry.getKey()),
                    "CAMPAIGN_" + rewardType + "_REWARD",
                    "CAMPAIGN",
                    rewardKey
            );
        }
        for (Map.Entry<String, Integer> entry
                : reward.getChips().entrySet()) {
            loadoutRepository.creditChip(
                    playerId,
                    entry.getKey(),
                    entry.getValue()
            );
        }
        return claim;
    }

    private StageProgressRow updatedProgress(
            String stageId,
            String mode,
            StageProgressRow previous,
            String result,
            String rating,
            long durationMs
    ) {
        boolean victory = "VICTORY".equals(result);
        int attempts = previous == null ? 0 : previous.getAttempts();
        int completions = previous == null ? 0 : previous.getCompletions();
        String bestRating = previous == null
                ? null
                : previous.getBestRating();
        Long bestDuration = previous == null
                ? null
                : previous.getBestDurationMs();
        if (victory) {
            completions += 1;
            bestRating = CampaignRules.betterRating(bestRating, rating);
            if (bestDuration == null || durationMs < bestDuration) {
                bestDuration = durationMs;
            }
        }
        return new StageProgressRow(
                stageId,
                mode,
                attempts + 1,
                completions,
                bestRating,
                bestDuration,
                result,
                rating
        );
    }

    private String campaignRulesRating(
            StageModeDefinition mode,
            boolean victory,
            CampaignBattleSettleRequest request
    ) {
        return CampaignRules.rating(
                mode.getRatingRules(),
                victory,
                request.getDurationMs(),
                request.getHpRatio(),
                request.isBossDefeated(),
                request.getOptionalObjectivesCompleted(),
                request.getOptionalObjectivesTotal(),
                request.getProtectedTargetsLost()
        );
    }

    private void validateSettleRequest(
            CampaignBattleSettleRequest request
    ) {
        if (request == null
                || request.getResult() == null
                || (!"VICTORY".equalsIgnoreCase(
                request.getResult().trim()
        ) && !"DEFEAT".equalsIgnoreCase(
                request.getResult().trim()
        ))
                || request.getDurationMs() < 0
                || request.getWaveReached() < 0
                || request.getHpRatio() < 0
                || request.getHpRatio() > 1
                || request.getOptionalObjectivesCompleted() < 0
                || request.getOptionalObjectivesTotal() < 0
                || request.getOptionalObjectivesCompleted()
                > request.getOptionalObjectivesTotal()
                || request.getProtectedTargetsLost() < 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_BATTLE_RESULT_INVALID",
                    "战斗结算数据不合法"
            );
        }
    }

    private Map<String, StageProgressRow> progressMap(long playerId) {
        Map<String, StageProgressRow> result = new LinkedHashMap<>();
        for (StageProgressRow row : campaign.loadStageProgress(playerId)) {
            result.put(
                    progressKey(row.getStageId(), row.getMode()),
                    row
            );
        }
        return result;
    }

    private StageDefinition requireStage(String stageId) {
        StageDefinition stage = catalogManager.stage(stageId);
        if (stage == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "CAMPAIGN_STAGE_NOT_FOUND",
                    "战役关卡不存在"
            );
        }
        return stage;
    }

    private void requirePlayer(long playerId) {
        if (players.findById(playerId) == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_TOKEN_INVALID",
                    "玩家不存在"
            );
        }
    }

    private void requireCampaignVersion(String version) {
        if (!catalogManager.catalog().getVersion().equals(version)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_VERSION_MISMATCH",
                    "客户端战役配置版本与服务端不一致"
            );
        }
    }

    private String normalizeMode(String mode) {
        String value = mode == null
                ? ""
                : mode.trim().toUpperCase();
        if (!CampaignCatalogManager.MODE_NORMAL.equals(value)
                && !CampaignCatalogManager.MODE_ELITE.equals(value)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_MODE_INVALID",
                    "关卡模式必须是 NORMAL 或 ELITE"
            );
        }
        return value;
    }

    private String normalizeRating(String rating) {
        String value = rating == null
                ? ""
                : rating.trim().toUpperCase();
        if (!RATING_ORDER.contains(value)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAMPAIGN_RATING_INVALID",
                    "通关评价必须是 CLEAR、EXCELLENT 或 PERFECT"
            );
        }
        return value;
    }

    private String progressKey(String stageId, String mode) {
        return stageId + "|" + mode;
    }

    private String ratingRewardKey(
            String stageId,
            String mode,
            String rating
    ) {
        return "RATING:" + stageId + ":" + mode + ":" + rating;
    }

    private String battleSnapshot(
            LoadoutManager.LoadoutBattleContext context,
            StageDefinition stage,
            String mode
    ) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("blueprintId", context.getBlueprint().getId());
        snapshot.put("name", context.getBlueprint().getName());
        snapshot.put("campaignVersion", catalogManager.catalog().getVersion());
        snapshot.put("campaignStageId", stage.getId());
        snapshot.put("battleStageId", stage.getBattleStageId());
        snapshot.put("mode", mode);
        snapshot.put("selection", context.getBlueprint().getSelection());
        snapshot.put("growth", context.getGrowth());
        snapshot.put("stats", context.getStats());
        snapshot.put("milestones", context.getStats().getMilestones());
        snapshot.put("configVersion", context.getBlueprint().getConfigVersion());
        snapshot.put("rulesVersion", RULES_VERSION);
        return writeJson(snapshot);
    }

    private RewardBundle readReward(String json) {
        try {
            return objectMapper.readValue(json, RewardBundle.class);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("战役奖励记录已损坏", error);
        }
    }

    private CampaignBattleSettleResponse readSettlement(String json) {
        try {
            return objectMapper.readValue(
                    json,
                    CampaignBattleSettleResponse.class
            );
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("战役结算记录已损坏", error);
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("无法保存战役 JSON", error);
        }
    }

    private static class QuestReconcileResult {
        private final List<QuestView> views;
        private final List<String> completedQuestIds;

        private QuestReconcileResult(
                List<QuestView> views,
                List<String> completedQuestIds
        ) {
            this.views = views;
            this.completedQuestIds = completedQuestIds;
        }
    }
}
