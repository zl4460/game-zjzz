package com.zjzz.server.repository;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class CampaignRepository {

    private final JdbcTemplate jdbc;

    public CampaignRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void lockPlayer(long playerId) {
        jdbc.query(
                "SELECT id FROM player WHERE id = ? FOR UPDATE",
                resultSet -> {
                    // 玩家行作为战役、燃料和奖励写入的统一串行化锁。
                },
                playerId
        );
    }

    public void ensureFuel(long playerId, int initial, Instant now) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_campaign_fuel WHERE player_id = ?",
                Integer.class,
                playerId
        );
        if (count != null && count > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_campaign_fuel "
                            + "(player_id, fuel, recovery_anchor_at, version) "
                            + "VALUES (?, ?, ?, 0)",
                    playerId,
                    initial,
                    Timestamp.from(now)
            );
        } catch (DuplicateKeyException ignored) {
            // 首次登录并发请求时，另一方已经创建燃料账户。
        }
    }

    public FuelRow lockFuel(long playerId) {
        List<FuelRow> rows = jdbc.query(
                "SELECT fuel, recovery_anchor_at, version "
                        + "FROM player_campaign_fuel "
                        + "WHERE player_id = ? FOR UPDATE",
                (result, index) -> new FuelRow(
                        result.getInt("fuel"),
                        result.getTimestamp("recovery_anchor_at").toInstant(),
                        result.getLong("version")
                ),
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public boolean saveFuel(
            long playerId,
            int fuel,
            Instant recoveryAnchorAt,
            long expectedVersion
    ) {
        return jdbc.update(
                "UPDATE player_campaign_fuel SET fuel = ?, recovery_anchor_at = ?, "
                        + "version = version + 1, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND version = ?",
                fuel,
                Timestamp.from(recoveryAnchorAt),
                playerId,
                expectedVersion
        ) > 0;
    }

    public List<StageProgressRow> loadStageProgress(long playerId) {
        List<StageProgressRow> rows = new ArrayList<>();
        jdbc.query(
                "SELECT stage_id, mode, attempts, completions, best_rating, "
                        + "best_duration_ms, last_result, last_rating "
                        + "FROM player_campaign_stage_progress "
                        + "WHERE player_id = ? ORDER BY stage_id, mode",
                resultSet -> {
                    long bestDuration = resultSet.getLong("best_duration_ms");
                    Long nullableBestDuration = resultSet.wasNull()
                            ? null
                            : bestDuration;
                    rows.add(new StageProgressRow(
                            resultSet.getString("stage_id"),
                            resultSet.getString("mode"),
                            resultSet.getInt("attempts"),
                            resultSet.getInt("completions"),
                            resultSet.getString("best_rating"),
                            nullableBestDuration,
                            resultSet.getString("last_result"),
                            resultSet.getString("last_rating")
                    ));
                },
                playerId
        );
        return rows;
    }

    public void saveStageProgress(
            long playerId,
            StageProgressRow progress
    ) {
        int updated = jdbc.update(
                "UPDATE player_campaign_stage_progress "
                        + "SET attempts = ?, completions = ?, best_rating = ?, "
                        + "best_duration_ms = ?, last_result = ?, last_rating = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND stage_id = ? AND mode = ?",
                progress.getAttempts(),
                progress.getCompletions(),
                progress.getBestRating(),
                progress.getBestDurationMs(),
                progress.getLastResult(),
                progress.getLastRating(),
                playerId,
                progress.getStageId(),
                progress.getMode()
        );
        if (updated > 0) {
            return;
        }
        jdbc.update(
                "INSERT INTO player_campaign_stage_progress "
                        + "(player_id, stage_id, mode, attempts, completions, "
                        + "best_rating, best_duration_ms, last_result, last_rating) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                playerId,
                progress.getStageId(),
                progress.getMode(),
                progress.getAttempts(),
                progress.getCompletions(),
                progress.getBestRating(),
                progress.getBestDurationMs(),
                progress.getLastResult(),
                progress.getLastRating()
        );
    }

    public RewardClaimRow findRewardClaim(
            long playerId,
            String rewardKey
    ) {
        List<RewardClaimRow> rows = jdbc.query(
                "SELECT reward_key, reward_type, stage_id, mode, rating, "
                        + "reward_json, claimed_at "
                        + "FROM player_campaign_reward_claim "
                        + "WHERE player_id = ? AND reward_key = ?",
                (result, index) -> new RewardClaimRow(
                        result.getString("reward_key"),
                        result.getString("reward_type"),
                        result.getString("stage_id"),
                        result.getString("mode"),
                        result.getString("rating"),
                        result.getString("reward_json"),
                        result.getTimestamp("claimed_at").toInstant()
                ),
                playerId,
                rewardKey
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public RewardClaimRow insertRewardClaim(
            long playerId,
            String rewardKey,
            String rewardType,
            String stageId,
            String mode,
            String rating,
            String rewardJson,
            Instant claimedAt
    ) {
        RewardClaimRow existing = findRewardClaim(playerId, rewardKey);
        if (existing != null) {
            return existing;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_campaign_reward_claim "
                            + "(player_id, reward_key, reward_type, stage_id, "
                            + "mode, rating, reward_json, claimed_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    playerId,
                    rewardKey,
                    rewardType,
                    stageId,
                    mode,
                    rating,
                    rewardJson,
                    Timestamp.from(claimedAt)
            );
        } catch (DuplicateKeyException ignored) {
            return findRewardClaim(playerId, rewardKey);
        }
        return findRewardClaim(playerId, rewardKey);
    }

    public Map<String, QuestStateRow> loadQuestStates(long playerId) {
        Map<String, QuestStateRow> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT quest_id, status, accepted_at, completed_at "
                        + "FROM player_campaign_quest_state "
                        + "WHERE player_id = ?",
                resultSet -> {
                    Timestamp accepted = resultSet.getTimestamp("accepted_at");
                    Timestamp completed = resultSet.getTimestamp(
                            "completed_at"
                    );
                    result.put(
                            resultSet.getString("quest_id"),
                            new QuestStateRow(
                                    resultSet.getString("quest_id"),
                                    resultSet.getString("status"),
                                    accepted == null
                                            ? null
                                            : accepted.toInstant(),
                                    completed == null
                                            ? null
                                            : completed.toInstant()
                            )
                    );
                },
                playerId
        );
        return result;
    }

    public Map<String, Map<String, QuestStepStateRow>>
    loadQuestStepStates(long playerId) {
        Map<String, Map<String, QuestStepStateRow>> result =
                new LinkedHashMap<>();
        jdbc.query(
                "SELECT quest_id, step_id, status, completed_at "
                        + "FROM player_campaign_quest_step_state "
                        + "WHERE player_id = ?",
                resultSet -> {
                    String questId = resultSet.getString("quest_id");
                    Timestamp completedAt = resultSet.getTimestamp(
                            "completed_at"
                    );
                    result.computeIfAbsent(
                            questId,
                            ignored -> new LinkedHashMap<>()
                    ).put(
                            resultSet.getString("step_id"),
                            new QuestStepStateRow(
                                    questId,
                                    resultSet.getString("step_id"),
                                    resultSet.getString("status"),
                                    completedAt == null
                                            ? null
                                            : completedAt.toInstant()
                            )
                    );
                },
                playerId
        );
        return result;
    }

    public void saveQuestState(
            long playerId,
            String questId,
            String status,
            Instant acceptedAt,
            Instant completedAt
    ) {
        int updated = jdbc.update(
                "UPDATE player_campaign_quest_state "
                        + "SET status = ?, accepted_at = ?, completed_at = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND quest_id = ?",
                status,
                timestamp(acceptedAt),
                timestamp(completedAt),
                playerId,
                questId
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_campaign_quest_state "
                            + "(player_id, quest_id, status, accepted_at, "
                            + "completed_at) VALUES (?, ?, ?, ?, ?)",
                    playerId,
                    questId,
                    status,
                    timestamp(acceptedAt),
                    timestamp(completedAt)
            );
        } catch (DuplicateKeyException ignored) {
            saveQuestState(
                    playerId,
                    questId,
                    status,
                    acceptedAt,
                    completedAt
            );
        }
    }

    public void saveQuestStepState(
            long playerId,
            String questId,
            String stepId,
            String status,
            Instant completedAt
    ) {
        int updated = jdbc.update(
                "UPDATE player_campaign_quest_step_state "
                        + "SET status = ?, completed_at = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND quest_id = ? AND step_id = ?",
                status,
                timestamp(completedAt),
                playerId,
                questId,
                stepId
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_campaign_quest_step_state "
                            + "(player_id, quest_id, step_id, status, completed_at) "
                            + "VALUES (?, ?, ?, ?, ?)",
                    playerId,
                    questId,
                    stepId,
                    status,
                    timestamp(completedAt)
            );
        } catch (DuplicateKeyException ignored) {
            saveQuestStepState(
                    playerId,
                    questId,
                    stepId,
                    status,
                    completedAt
            );
        }
    }

    public void createBattleBinding(
            String battleId,
            long playerId,
            String stageId,
            String mode,
            String battleStageId,
            String ratingRuleVersion,
            int fuelCost
    ) {
        jdbc.update(
                "INSERT INTO campaign_battle_session "
                        + "(battle_id, player_id, stage_id, mode, battle_stage_id, "
                        + "rating_rule_version, fuel_cost) VALUES (?, ?, ?, ?, ?, ?, ?)",
                battleId,
                playerId,
                stageId,
                mode,
                battleStageId,
                ratingRuleVersion,
                fuelCost
        );
    }

    public BattleBinding findBattleBinding(
            long playerId,
            String battleId
    ) {
        List<BattleBinding> rows = jdbc.query(
                "SELECT stage_id, mode, battle_stage_id, rating_rule_version, "
                        + "fuel_cost FROM campaign_battle_session "
                        + "WHERE battle_id = ? AND player_id = ?",
                (result, index) -> new BattleBinding(
                        result.getString("stage_id"),
                        result.getString("mode"),
                        result.getString("battle_stage_id"),
                        result.getString("rating_rule_version"),
                        result.getInt("fuel_cost")
                ),
                battleId,
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    private static Timestamp timestamp(Instant value) {
        return value == null ? null : Timestamp.from(value);
    }

    public static class FuelRow {
        private final int fuel;
        private final Instant recoveryAnchorAt;
        private final long version;

        public FuelRow(int fuel, Instant recoveryAnchorAt, long version) {
            this.fuel = fuel;
            this.recoveryAnchorAt = recoveryAnchorAt;
            this.version = version;
        }

        public int getFuel() {
            return fuel;
        }

        public Instant getRecoveryAnchorAt() {
            return recoveryAnchorAt;
        }

        public long getVersion() {
            return version;
        }
    }

    public static class StageProgressRow {
        private final String stageId;
        private final String mode;
        private final int attempts;
        private final int completions;
        private final String bestRating;
        private final Long bestDurationMs;
        private final String lastResult;
        private final String lastRating;

        public StageProgressRow(
                String stageId,
                String mode,
                int attempts,
                int completions,
                String bestRating,
                Long bestDurationMs,
                String lastResult,
                String lastRating
        ) {
            this.stageId = stageId;
            this.mode = mode;
            this.attempts = attempts;
            this.completions = completions;
            this.bestRating = bestRating;
            this.bestDurationMs = bestDurationMs;
            this.lastResult = lastResult;
            this.lastRating = lastRating;
        }

        public String getStageId() {
            return stageId;
        }

        public String getMode() {
            return mode;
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

        public String getLastResult() {
            return lastResult;
        }

        public String getLastRating() {
            return lastRating;
        }
    }

    public static class RewardClaimRow {
        private final String rewardKey;
        private final String rewardType;
        private final String stageId;
        private final String mode;
        private final String rating;
        private final String rewardJson;
        private final Instant claimedAt;

        public RewardClaimRow(
                String rewardKey,
                String rewardType,
                String stageId,
                String mode,
                String rating,
                String rewardJson,
                Instant claimedAt
        ) {
            this.rewardKey = rewardKey;
            this.rewardType = rewardType;
            this.stageId = stageId;
            this.mode = mode;
            this.rating = rating;
            this.rewardJson = rewardJson;
            this.claimedAt = claimedAt;
        }

        public String getRewardKey() {
            return rewardKey;
        }

        public String getRewardType() {
            return rewardType;
        }

        public String getStageId() {
            return stageId;
        }

        public String getMode() {
            return mode;
        }

        public String getRating() {
            return rating;
        }

        public String getRewardJson() {
            return rewardJson;
        }

        public Instant getClaimedAt() {
            return claimedAt;
        }
    }

    public static class QuestStateRow {
        private final String questId;
        private final String status;
        private final Instant acceptedAt;
        private final Instant completedAt;

        public QuestStateRow(
                String questId,
                String status,
                Instant acceptedAt,
                Instant completedAt
        ) {
            this.questId = questId;
            this.status = status;
            this.acceptedAt = acceptedAt;
            this.completedAt = completedAt;
        }

        public String getQuestId() {
            return questId;
        }

        public String getStatus() {
            return status;
        }

        public Instant getAcceptedAt() {
            return acceptedAt;
        }

        public Instant getCompletedAt() {
            return completedAt;
        }
    }

    public static class QuestStepStateRow {
        private final String questId;
        private final String stepId;
        private final String status;
        private final Instant completedAt;

        public QuestStepStateRow(
                String questId,
                String stepId,
                String status,
                Instant completedAt
        ) {
            this.questId = questId;
            this.stepId = stepId;
            this.status = status;
            this.completedAt = completedAt;
        }

        public String getQuestId() {
            return questId;
        }

        public String getStepId() {
            return stepId;
        }

        public String getStatus() {
            return status;
        }

        public Instant getCompletedAt() {
            return completedAt;
        }
    }

    public static class BattleBinding {
        private final String stageId;
        private final String mode;
        private final String battleStageId;
        private final String ratingRuleVersion;
        private final int fuelCost;

        public BattleBinding(
                String stageId,
                String mode,
                String battleStageId,
                String ratingRuleVersion,
                int fuelCost
        ) {
            this.stageId = stageId;
            this.mode = mode;
            this.battleStageId = battleStageId;
            this.ratingRuleVersion = ratingRuleVersion;
            this.fuelCost = fuelCost;
        }

        public String getStageId() {
            return stageId;
        }

        public String getMode() {
            return mode;
        }

        public String getBattleStageId() {
            return battleStageId;
        }

        public String getRatingRuleVersion() {
            return ratingRuleVersion;
        }

        public int getFuelCost() {
            return fuelCost;
        }
    }
}
