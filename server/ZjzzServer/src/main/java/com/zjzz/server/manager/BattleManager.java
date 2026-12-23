package com.zjzz.server.manager;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.AssemblyStats;
import com.zjzz.server.model.BattleReward;
import com.zjzz.server.model.BattleSettleRequest;
import com.zjzz.server.model.BattleSettleResponse;
import com.zjzz.server.model.BattleStartRequest;
import com.zjzz.server.model.BattleStartResponse;
import com.zjzz.server.model.RewardResponse;
import com.zjzz.server.model.PartGrowthSnapshot;
import com.zjzz.server.model.StageProgressResponse;
import com.zjzz.server.repository.BattleRepository;
import com.zjzz.server.repository.BlueprintRepository;
import com.zjzz.server.repository.ItemInventoryRepository;
import com.zjzz.server.repository.LoadoutRepository;
import com.zjzz.server.repository.PlayerRepository;
import com.zjzz.server.repository.ProgressRepository;
import com.zjzz.server.repository.WalletRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class BattleManager {

    private static final String RULES_VERSION = "p0-rules-2";

    private final BattleRepository battles;
    private final BlueprintRepository blueprints;
    private final PlayerRepository players;
    private final WalletRepository wallets;
    private final ItemInventoryRepository items;
    private final LoadoutRepository loadouts;
    private final BattleRewardManager rewardManager;
    private final AssemblyManager assembly;
    private final PlayerStateManager playerState;
    private final ProgressManager progress;
    private final ProgressRepository progressRepository;
    private final PartGrowthManager growthManager;
    private final ObjectMapper objectMapper;
    private final SecureRandom random = new SecureRandom();
    private final long settlementWindowSeconds;

    public BattleManager(
            BattleRepository battles,
            BlueprintRepository blueprints,
            PlayerRepository players,
            WalletRepository wallets,
            ItemInventoryRepository items,
            LoadoutRepository loadouts,
            BattleRewardManager rewardManager,
            AssemblyManager assembly,
            PlayerStateManager playerState,
            ProgressManager progress,
            ProgressRepository progressRepository,
            PartGrowthManager growthManager,
            ObjectMapper objectMapper,
            @Value("${app.battle.settlement-window-seconds}") long settlementWindowSeconds
    ) {
        if (settlementWindowSeconds <= 0) {
            throw new IllegalStateException("战斗结算有效期必须大于 0");
        }
        this.battles = battles;
        this.blueprints = blueprints;
        this.players = players;
        this.wallets = wallets;
        this.items = items;
        this.loadouts = loadouts;
        this.rewardManager = rewardManager;
        this.assembly = assembly;
        this.playerState = playerState;
        this.progress = progress;
        this.progressRepository = progressRepository;
        this.growthManager = growthManager;
        this.objectMapper = objectMapper;
        this.settlementWindowSeconds = settlementWindowSeconds;
    }

    @Transactional
    public BattleStartResponse start(long playerId, BattleStartRequest request) {
        playerState.requirePlayer(playerId);
        playerState.requireConfigVersion(request.getConfigVersion());
        String stageId = request.getStageId() == null
                ? ""
                : request.getStageId().trim();
        if (stageId.isEmpty() || stageId.length() > 64) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "STAGE_ID_INVALID",
                    "关卡 ID 不能为空"
            );
        }
        BlueprintRepository.StoredBlueprint blueprint = blueprints.findById(
                playerId,
                request.getBlueprintId()
        );
        if (blueprint == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "BLUEPRINT_NOT_FOUND",
                    "蓝图不存在或不属于当前玩家"
            );
        }
        PartGrowthSnapshot growth = growthManager.loadSnapshot(playerId);
        AssemblyValidationResult validation = assembly.validate(
                blueprint.getSelection(),
                players.loadOwnedPartIds(playerId),
                growth
        );
        if (!validation.isValid()) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "BLUEPRINT_INVALID",
                    "开战蓝图不再合法"
            );
        }
        String battleId = UUID.randomUUID().toString();
        long seed = random.nextLong() & Long.MAX_VALUE;
        Instant now = Instant.now();
        battles.create(
                battleId,
                playerId,
                stageId,
                seed,
                blueprint.getConfigVersion(),
                RULES_VERSION,
                snapshot(
                        blueprint,
                        validation.getStats(),
                        growth,
                        SlotMilestoneRules.resolve(
                                blueprint.getSelection(),
                                growth
                        )
                ),
                now
        );
        return new BattleStartResponse(
                battleId,
                seed,
                blueprint.getConfigVersion(),
                RULES_VERSION,
                now.plusSeconds(settlementWindowSeconds)
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public BattleSettleResponse settle(
            long playerId,
            String battleId,
            BattleSettleRequest request
    ) {
        BattleRepository.StoredBattle battle = battles.findForUpdate(playerId, battleId);
        if (battle == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "BATTLE_NOT_FOUND",
                    "战斗不存在或不属于当前玩家"
            );
        }
        if (battle.getRulesVersion() != null
                && battle.getRulesVersion().startsWith("campaign-")) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CAMPAIGN_BATTLE_ENDPOINT_REQUIRED",
                    "战役战斗必须通过战役结算接口提交"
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
        String result = request.getResult() == null
                ? ""
                : request.getResult().trim().toUpperCase();
        if (!"VICTORY".equals(result) && !"DEFEAT".equals(result)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "BATTLE_RESULT_INVALID",
                    "result 必须是 VICTORY 或 DEFEAT"
            );
        }
        if (request.getDurationMs() < 0
                || request.getWaveReached() < 0
                || request.getWaveReached() > 3) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "BATTLE_RESULT_INVALID",
                    "战斗时长或波次不合法"
            );
        }

        StageProgressResponse stageProgress = progressRepository
                .loadStages(playerId)
                .get(battle.getStageId());
        int completedBefore = stageProgress == null
                ? 0
                : stageProgress.getCompletions();
        BattleReward reward = rewardManager.rewardFor(
                battle.getStageId(),
                result,
                completedBefore
        );
        long metal = reward.getMetal();
        long crystal = reward.getCrystal();
        wallets.credit(playerId, metal, crystal);
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        wallets.addLedger(
                playerId,
                "METAL",
                metal,
                wallet.getMetal(),
                "BATTLE_REWARD",
                "BATTLE",
                battleId
        );
        wallets.addLedger(
                playerId,
                "CRYSTAL",
                crystal,
                wallet.getCrystal(),
                "BATTLE_REWARD",
                "BATTLE",
                battleId
        );
        if (reward.getCalibrationChips() > 0) {
            items.credit(
                    playerId,
                    BattleRewardManager.CALIBRATION_CHIP_ID,
                    reward.getCalibrationChips()
            );
            wallets.addLedger(
                    playerId,
                    "CALIBRATION_CHIP",
                    reward.getCalibrationChips(),
                    items.quantity(
                            playerId,
                            BattleRewardManager.CALIBRATION_CHIP_ID
                    ),
                    "BATTLE_REWARD",
                    "BATTLE",
                    battleId
            );
        }
        for (Map.Entry<String, Integer> rewardChip
                : reward.getChipRewards().entrySet()) {
            if (rewardChip.getValue() <= 0) {
                continue;
            }
            loadouts.creditChip(
                    playerId,
                    rewardChip.getKey(),
                    rewardChip.getValue()
            );
        }

        Instant settledAt = Instant.now();
        BattleSettleResponse response = new BattleSettleResponse(
                battleId,
                result,
                new RewardResponse(
                        metal,
                        crystal,
                        reward.getCalibrationChips(),
                        reward.getChipRewards()
                ),
                settledAt
        );
        battles.settle(playerId, battleId, writeJson(response), settledAt);
        progress.recordBattle(
                playerId,
                battle.getStageId(),
                result,
                request.getDurationMs()
        );
        return response;
    }

    private String snapshot(
            BlueprintRepository.StoredBlueprint blueprint,
            AssemblyStats stats,
            PartGrowthSnapshot growth,
            Map<String, Object> slotMilestones
    ) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("blueprintId", blueprint.getId());
        snapshot.put("name", blueprint.getName());
        snapshot.put("selection", blueprint.getSelection());
        snapshot.put("growth", growth);
        snapshot.put("stats", stats);
        snapshot.put("slotMilestones", slotMilestones);
        snapshot.put("configVersion", blueprint.getConfigVersion());
        return writeJson(snapshot);
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("无法保存战斗 JSON", error);
        }
    }

    private BattleSettleResponse readSettlement(String json) {
        try {
            return objectMapper.readValue(json, BattleSettleResponse.class);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("数据库中的结算结果已损坏", error);
        }
    }
}
