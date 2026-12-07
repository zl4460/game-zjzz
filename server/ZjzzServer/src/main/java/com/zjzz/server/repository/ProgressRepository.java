package com.zjzz.server.repository;

import com.zjzz.server.model.StageProgressResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class ProgressRepository {

    private final JdbcTemplate jdbc;

    public ProgressRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void ensure(long playerId) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_progress WHERE player_id = ?",
                Integer.class,
                playerId
        );
        if (count != null && count > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_progress "
                            + "(player_id, supply_ready_at) VALUES (?, ?)",
                    playerId,
                    Timestamp.from(Instant.now().minusSeconds(180))
            );
        } catch (org.springframework.dao.DuplicateKeyException ignored) {
            // 并发首次读取时另一个请求已完成初始化。
        }
    }

    public Snapshot load(long playerId) {
        ensure(playerId);
        return jdbc.queryForObject(
                "SELECT commander_level, xp, hull_condition, main_progress, "
                        + "arena_rating, supply_ready_at "
                        + "FROM player_progress WHERE player_id = ?",
                (result, index) -> new Snapshot(
                        result.getInt("commander_level"),
                        result.getInt("xp"),
                        result.getInt("hull_condition"),
                        result.getInt("main_progress"),
                        result.getInt("arena_rating"),
                        result.getTimestamp("supply_ready_at").toInstant()
                ),
                playerId
        );
    }

    public void update(
            long playerId,
            int level,
            int xp,
            int hullCondition,
            int mainProgress,
            int arenaRating,
            Instant supplyReadyAt
    ) {
        jdbc.update(
                "UPDATE player_progress SET commander_level = ?, xp = ?, "
                        + "hull_condition = ?, main_progress = ?, arena_rating = ?, "
                        + "supply_ready_at = ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ?",
                level,
                xp,
                hullCondition,
                mainProgress,
                arenaRating,
                Timestamp.from(supplyReadyAt),
                playerId
        );
    }

    public void recordStage(
            long playerId,
            String stageId,
            String result,
            long durationMs
    ) {
        int updated = jdbc.update(
                "UPDATE player_stage_progress SET attempts = attempts + 1, "
                        + "completions = completions + CASE WHEN ? = 'VICTORY' THEN 1 ELSE 0 END, "
                        + "best_duration_ms = CASE "
                        + "WHEN ? = 'VICTORY' AND (best_duration_ms IS NULL OR best_duration_ms > ?) "
                        + "THEN ? ELSE best_duration_ms END, "
                        + "last_result = ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND stage_id = ?",
                result,
                result,
                durationMs,
                durationMs,
                result,
                playerId,
                stageId
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_stage_progress "
                            + "(player_id, stage_id, attempts, completions, "
                            + "best_duration_ms, last_result) VALUES (?, ?, 1, ?, ?, ?)",
                    playerId,
                    stageId,
                    "VICTORY".equals(result) ? 1 : 0,
                    "VICTORY".equals(result) ? durationMs : null,
                    result
            );
        } catch (org.springframework.dao.DuplicateKeyException ignored) {
            recordStage(playerId, stageId, result, durationMs);
        }
    }

    public Map<String, StageProgressResponse> loadStages(long playerId) {
        Map<String, StageProgressResponse> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT stage_id, attempts, completions, best_duration_ms, last_result "
                        + "FROM player_stage_progress WHERE player_id = ? ORDER BY stage_id",
                resultSet -> {
                    long best = resultSet.getLong("best_duration_ms");
                    result.put(
                            resultSet.getString("stage_id"),
                            new StageProgressResponse(
                                    resultSet.getInt("attempts"),
                                    resultSet.getInt("completions"),
                                    resultSet.wasNull() ? null : best,
                                    resultSet.getString("last_result")
                            )
                    );
                },
                playerId
        );
        return result;
    }

    public static class Snapshot {
        private final int level;
        private final int xp;
        private final int hullCondition;
        private final int mainProgress;
        private final int arenaRating;
        private final Instant supplyReadyAt;

        public Snapshot(
                int level,
                int xp,
                int hullCondition,
                int mainProgress,
                int arenaRating,
                Instant supplyReadyAt
        ) {
            this.level = level;
            this.xp = xp;
            this.hullCondition = hullCondition;
            this.mainProgress = mainProgress;
            this.arenaRating = arenaRating;
            this.supplyReadyAt = supplyReadyAt;
        }

        public int getLevel() {
            return level;
        }

        public int getXp() {
            return xp;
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
    }
}
