package com.zjzz.server.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.AssemblyStats;
import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.PartGrowthSnapshot;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

@Repository
public class BlueprintRepository {

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public BlueprintRepository(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    public StoredBlueprint findById(long playerId, long blueprintId) {
        List<StoredBlueprint> rows = jdbc.query(
                "SELECT id, player_id, name, blueprint_json, computed_json, "
                        + "growth_json, config_version, version, updated_at "
                        + "FROM mech_blueprint WHERE id = ? AND player_id = ?",
                (result, index) -> map(result),
                blueprintId,
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public StoredBlueprint findLatest(long playerId) {
        List<StoredBlueprint> rows = jdbc.query(
                "SELECT id, player_id, name, blueprint_json, computed_json, "
                        + "growth_json, config_version, version, updated_at "
                        + "FROM mech_blueprint WHERE player_id = ? "
                        + "ORDER BY updated_at DESC, id DESC LIMIT 1",
                (result, index) -> map(result),
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public StoredBlueprint create(
            long playerId,
            String name,
            String configVersion,
            BlueprintSelection selection,
            AssemblyStats stats,
            PartGrowthSnapshot growth
    ) {
        Instant now = Instant.now();
        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO mech_blueprint "
                            + "(player_id, name, blueprint_json, computed_json, "
                            + "growth_json, config_version, version, created_at, updated_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)",
                    new String[]{"id"}
            );
            statement.setLong(1, playerId);
            statement.setString(2, name);
            statement.setString(3, json(selection));
            statement.setString(4, json(stats));
            statement.setString(5, json(growth));
            statement.setString(6, configVersion);
            statement.setTimestamp(7, Timestamp.from(now));
            statement.setTimestamp(8, Timestamp.from(now));
            return statement;
        }, keys);
        Number id = keys.getKey();
        if (id == null) {
            throw new IllegalStateException("创建蓝图后未返回蓝图 ID");
        }
        return findById(playerId, id.longValue());
    }

    public boolean update(
            long playerId,
            long blueprintId,
            long expectedVersion,
            String name,
            String configVersion,
            BlueprintSelection selection,
            AssemblyStats stats,
            PartGrowthSnapshot growth
    ) {
        int updated = jdbc.update(
                "UPDATE mech_blueprint SET name = ?, blueprint_json = ?, "
                        + "computed_json = ?, growth_json = ?, config_version = ?, "
                        + "version = version + 1, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE id = ? AND player_id = ? AND version = ?",
                name,
                json(selection),
                json(stats),
                json(growth),
                configVersion,
                blueprintId,
                playerId,
                expectedVersion
        );
        return updated == 1;
    }

    private StoredBlueprint map(java.sql.ResultSet result) throws java.sql.SQLException {
        try {
            return new StoredBlueprint(
                    result.getLong("id"),
                    result.getLong("player_id"),
                    result.getString("name"),
                    objectMapper.readValue(
                            result.getString("blueprint_json"),
                            BlueprintSelection.class
                    ),
                    objectMapper.readValue(
                            result.getString("computed_json"),
                            AssemblyStats.class
                    ),
                    readGrowth(result.getString("growth_json")),
                    result.getString("config_version"),
                    result.getLong("version"),
                    result.getTimestamp("updated_at").toInstant()
            );
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("数据库中的蓝图 JSON 已损坏", error);
        }
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("无法序列化蓝图", error);
        }
    }

    private PartGrowthSnapshot readGrowth(String json) {
        if (json == null || json.trim().isEmpty()) {
            return new PartGrowthSnapshot();
        }
        try {
            return objectMapper.readValue(json, PartGrowthSnapshot.class);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("数据库中的部件成长快照已损坏", error);
        }
    }

    public static class StoredBlueprint {
        private final long id;
        private final long playerId;
        private final String name;
        private final BlueprintSelection selection;
        private final AssemblyStats stats;
        private final PartGrowthSnapshot growth;
        private final String configVersion;
        private final long version;
        private final Instant updatedAt;

        public StoredBlueprint(
                long id,
                long playerId,
                String name,
                BlueprintSelection selection,
                AssemblyStats stats,
                PartGrowthSnapshot growth,
                String configVersion,
                long version,
                Instant updatedAt
        ) {
            this.id = id;
            this.playerId = playerId;
            this.name = name;
            this.selection = selection;
            this.stats = stats;
            this.growth = growth == null ? new PartGrowthSnapshot() : growth;
            this.configVersion = configVersion;
            this.version = version;
            this.updatedAt = updatedAt;
        }

        public long getId() {
            return id;
        }

        public long getPlayerId() {
            return playerId;
        }

        public String getName() {
            return name;
        }

        public BlueprintSelection getSelection() {
            return selection;
        }

        public AssemblyStats getStats() {
            return stats;
        }

        public PartGrowthSnapshot getGrowth() {
            return growth;
        }

        public String getConfigVersion() {
            return configVersion;
        }

        public long getVersion() {
            return version;
        }

        public Instant getUpdatedAt() {
            return updatedAt;
        }
    }
}
