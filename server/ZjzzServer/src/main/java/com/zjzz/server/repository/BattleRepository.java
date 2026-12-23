package com.zjzz.server.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

@Repository
public class BattleRepository {

    private final JdbcTemplate jdbc;

    public BattleRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void create(
            String battleId,
            long playerId,
            String stageId,
            long seed,
            String configVersion,
            String rulesVersion,
            String blueprintSnapshot,
            Instant startedAt
    ) {
        jdbc.update(
                "INSERT INTO battle_session "
                        + "(id, player_id, stage_id, seed, config_version, rules_version, "
                        + "blueprint_snapshot_json, status, started_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, 'STARTED', ?)",
                battleId,
                playerId,
                stageId,
                seed,
                configVersion,
                rulesVersion,
                blueprintSnapshot,
                Timestamp.from(startedAt)
        );
    }

    public StoredBattle findForUpdate(long playerId, String battleId) {
        List<StoredBattle> rows = jdbc.query(
                "SELECT id, player_id, stage_id, rules_version, status, "
                        + "started_at, result_json "
                        + "FROM battle_session WHERE id = ? AND player_id = ? FOR UPDATE",
                (result, index) -> new StoredBattle(
                        result.getString("id"),
                        result.getLong("player_id"),
                        result.getString("stage_id"),
                        result.getString("rules_version"),
                        result.getString("status"),
                        result.getTimestamp("started_at").toInstant(),
                        result.getString("result_json")
                ),
                battleId,
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public StoredBattle find(long playerId, String battleId) {
        List<StoredBattle> rows = jdbc.query(
                "SELECT id, player_id, stage_id, rules_version, status, "
                        + "started_at, result_json "
                        + "FROM battle_session WHERE id = ? AND player_id = ?",
                (result, index) -> new StoredBattle(
                        result.getString("id"),
                        result.getLong("player_id"),
                        result.getString("stage_id"),
                        result.getString("rules_version"),
                        result.getString("status"),
                        result.getTimestamp("started_at").toInstant(),
                        result.getString("result_json")
                ),
                battleId,
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public void settle(
            long playerId,
            String battleId,
            String resultJson,
            Instant settledAt
    ) {
        jdbc.update(
                "UPDATE battle_session SET status = 'SETTLED', result_json = ?, "
                        + "settled_at = ? WHERE id = ? AND player_id = ? AND status = 'STARTED'",
                resultJson,
                Timestamp.from(settledAt),
                battleId,
                playerId
        );
    }

    public void expire(long playerId, String battleId) {
        jdbc.update(
                "UPDATE battle_session SET status = 'EXPIRED' "
                        + "WHERE id = ? AND player_id = ? AND status = 'STARTED'",
                battleId,
                playerId
        );
    }

    public static class StoredBattle {
        private final String id;
        private final long playerId;
        private final String stageId;
        private final String rulesVersion;
        private final String status;
        private final Instant startedAt;
        private final String resultJson;

        public StoredBattle(
                String id,
                long playerId,
                String stageId,
                String rulesVersion,
                String status,
                Instant startedAt,
                String resultJson
        ) {
            this.id = id;
            this.playerId = playerId;
            this.stageId = stageId;
            this.rulesVersion = rulesVersion;
            this.status = status;
            this.startedAt = startedAt;
            this.resultJson = resultJson;
        }

        public String getId() {
            return id;
        }

        public long getPlayerId() {
            return playerId;
        }

        public String getStageId() {
            return stageId;
        }

        public String getRulesVersion() {
            return rulesVersion;
        }

        public String getStatus() {
            return status;
        }

        public Instant getStartedAt() {
            return startedAt;
        }

        public String getResultJson() {
            return resultJson;
        }
    }
}
