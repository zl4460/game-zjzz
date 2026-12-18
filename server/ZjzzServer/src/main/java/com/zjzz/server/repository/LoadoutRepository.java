package com.zjzz.server.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.model.LoadoutEffectiveStats;
import com.zjzz.server.model.LoadoutSelection;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class LoadoutRepository {

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public LoadoutRepository(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    public StoredBlueprint findByPlayer(long playerId) {
        List<StoredBlueprint> rows = jdbc.query(
                "SELECT id, player_id, name, blueprint_json, config_version, "
                        + "version, updated_at FROM player_loadout_blueprint "
                        + "WHERE player_id = ?",
                (result, index) -> mapBlueprint(result),
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public void lockPlayer(long playerId) {
        jdbc.query(
                "SELECT id FROM player WHERE id = ? FOR UPDATE",
                resultSet -> {
                    // FOR UPDATE 锁定玩家行，串行化蓝图、强化和芯片写入。
                },
                playerId
        );
    }

    public StoredBlueprint findById(long playerId, long blueprintId) {
        List<StoredBlueprint> rows = jdbc.query(
                "SELECT id, player_id, name, blueprint_json, config_version, "
                        + "version, updated_at FROM player_loadout_blueprint "
                        + "WHERE id = ? AND player_id = ?",
                (result, index) -> mapBlueprint(result),
                blueprintId,
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public StoredBlueprint create(
            long playerId,
            String name,
            String configVersion,
            LoadoutSelection selection,
            LoadoutEffectiveStats stats
    ) {
        Instant now = Instant.now();
        KeyHolder keys = new GeneratedKeyHolder();
        try {
            jdbc.update(connection -> {
                PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO player_loadout_blueprint "
                                + "(player_id, name, blueprint_json, computed_json, "
                                + "config_version, version, created_at, updated_at) "
                                + "VALUES (?, ?, ?, ?, ?, 0, ?, ?)",
                        new String[]{"id"}
                );
                statement.setLong(1, playerId);
                statement.setString(2, name);
                statement.setString(3, json(selection));
                statement.setString(4, json(stats));
                statement.setString(5, configVersion);
                statement.setTimestamp(6, Timestamp.from(now));
                statement.setTimestamp(7, Timestamp.from(now));
                return statement;
            }, keys);
        } catch (DuplicateKeyException ignored) {
            return findByPlayer(playerId);
        }
        Number id = keys.getKey();
        if (id == null) {
            throw new IllegalStateException("创建两槽位蓝图后未返回蓝图 ID");
        }
        return findById(playerId, id.longValue());
    }

    public boolean update(
            long playerId,
            long blueprintId,
            long expectedVersion,
            String name,
            String configVersion,
            LoadoutSelection selection,
            LoadoutEffectiveStats stats
    ) {
        return jdbc.update(
                "UPDATE player_loadout_blueprint SET name = ?, blueprint_json = ?, "
                        + "computed_json = ?, config_version = ?, "
                        + "version = version + 1, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE id = ? AND player_id = ? AND version = ?",
                name,
                json(selection),
                json(stats),
                configVersion,
                blueprintId,
                playerId,
                expectedVersion
        ) == 1;
    }

    public Map<String, Integer> loadLevels(long playerId) {
        Map<String, Integer> levels = new LinkedHashMap<>();
        jdbc.query(
                "SELECT slot_key, level FROM player_loadout_slot_upgrade "
                        + "WHERE player_id = ?",
                resultSet -> {
                    levels.put(
                            resultSet.getString("slot_key"),
                            resultSet.getInt("level")
                    );
                },
                playerId
        );
        return levels;
    }

    public int level(long playerId, String slot) {
        List<Integer> rows = jdbc.query(
                "SELECT level FROM player_loadout_slot_upgrade "
                        + "WHERE player_id = ? AND slot_key = ?",
                (result, index) -> result.getInt("level"),
                playerId,
                slot
        );
        return rows.isEmpty() ? 1 : rows.get(0);
    }

    public void upsertLevel(long playerId, String slot, int level) {
        int updated = jdbc.update(
                "UPDATE player_loadout_slot_upgrade SET level = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND slot_key = ?",
                level,
                playerId,
                slot
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_loadout_slot_upgrade "
                            + "(player_id, slot_key, level) VALUES (?, ?, ?)",
                    playerId,
                    slot,
                    level
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_loadout_slot_upgrade SET level = ?, "
                            + "updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND slot_key = ?",
                    level,
                    playerId,
                    slot
            );
        }
    }

    public Map<String, List<String>> loadSockets(long playerId) {
        Map<String, List<String>> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT item_id, socket_index, chip_id "
                        + "FROM player_loadout_sockets WHERE player_id = ? "
                        + "ORDER BY item_id, socket_index",
                resultSet -> {
                    String itemId = resultSet.getString("item_id");
                    List<String> sockets = result.computeIfAbsent(
                            itemId,
                            ignored -> new ArrayList<>(Arrays.asList(null, null))
                    );
                    sockets.set(
                            resultSet.getInt("socket_index"),
                            resultSet.getString("chip_id")
                    );
                },
                playerId
        );
        return result;
    }

    public String findSocket(long playerId, String itemId, int socketIndex) {
        List<String> rows = jdbc.query(
                "SELECT chip_id FROM player_loadout_sockets "
                        + "WHERE player_id = ? AND item_id = ? AND socket_index = ?",
                (result, index) -> result.getString("chip_id"),
                playerId,
                itemId,
                socketIndex
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public void upsertSocket(
            long playerId,
            String itemId,
            int socketIndex,
            String chipId
    ) {
        int updated = jdbc.update(
                "UPDATE player_loadout_sockets SET chip_id = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND item_id = ? AND socket_index = ?",
                chipId,
                playerId,
                itemId,
                socketIndex
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_loadout_sockets "
                            + "(player_id, item_id, socket_index, chip_id) "
                            + "VALUES (?, ?, ?, ?)",
                    playerId,
                    itemId,
                    socketIndex,
                    chipId
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_loadout_sockets SET chip_id = ?, "
                            + "updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND item_id = ? AND socket_index = ?",
                    chipId,
                    playerId,
                    itemId,
                    socketIndex
            );
        }
    }

    public void deleteSocket(long playerId, String itemId, int socketIndex) {
        jdbc.update(
                "DELETE FROM player_loadout_sockets "
                        + "WHERE player_id = ? AND item_id = ? AND socket_index = ?",
                playerId,
                itemId,
                socketIndex
        );
    }

    public void ensureStarterChip(long playerId, String chipId, int quantity) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_loadout_chip_inventory "
                        + "WHERE player_id = ? AND chip_id = ?",
                Integer.class,
                playerId,
                chipId
        );
        if (count != null && count > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_loadout_chip_inventory "
                            + "(player_id, chip_id, quantity) VALUES (?, ?, ?)",
                    playerId,
                    chipId,
                    quantity
            );
        } catch (DuplicateKeyException ignored) {
            // 并发首次加载时另一方已经补齐该芯片。
        }
    }

    public Map<String, Integer> loadChipInventory(long playerId) {
        Map<String, Integer> inventory = new LinkedHashMap<>();
        jdbc.query(
                "SELECT chip_id, quantity FROM player_loadout_chip_inventory "
                        + "WHERE player_id = ? ORDER BY chip_id",
                resultSet -> {
                    inventory.put(
                            resultSet.getString("chip_id"),
                            resultSet.getInt("quantity")
                    );
                },
                playerId
        );
        return inventory;
    }

    public boolean debitChip(long playerId, String chipId, int amount) {
        if (amount <= 0) {
            return true;
        }
        return jdbc.update(
                "UPDATE player_loadout_chip_inventory "
                        + "SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND chip_id = ? AND quantity >= ?",
                amount,
                playerId,
                chipId,
                amount
        ) > 0;
    }

    public void creditChip(long playerId, String chipId, int amount) {
        if (amount <= 0) {
            return;
        }
        int updated = jdbc.update(
                "UPDATE player_loadout_chip_inventory "
                        + "SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND chip_id = ?",
                amount,
                playerId,
                chipId
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_loadout_chip_inventory "
                            + "(player_id, chip_id, quantity) VALUES (?, ?, ?)",
                    playerId,
                    chipId,
                    amount
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_loadout_chip_inventory "
                            + "SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND chip_id = ?",
                    amount,
                    playerId,
                    chipId
            );
        }
    }

    private StoredBlueprint mapBlueprint(java.sql.ResultSet result)
            throws java.sql.SQLException {
        try {
            return new StoredBlueprint(
                    result.getLong("id"),
                    result.getLong("player_id"),
                    result.getString("name"),
                    objectMapper.readValue(
                            result.getString("blueprint_json"),
                            LoadoutSelection.class
                    ),
                    result.getString("config_version"),
                    result.getLong("version"),
                    result.getTimestamp("updated_at").toInstant()
            );
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("数据库中的两槽位蓝图 JSON 已损坏", error);
        }
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("无法序列化两槽位蓝图", error);
        }
    }

    public static class StoredBlueprint {
        private final long id;
        private final long playerId;
        private final String name;
        private final LoadoutSelection selection;
        private final String configVersion;
        private final long version;
        private final Instant updatedAt;

        public StoredBlueprint(
                long id,
                long playerId,
                String name,
                LoadoutSelection selection,
                String configVersion,
                long version,
                Instant updatedAt
        ) {
            this.id = id;
            this.playerId = playerId;
            this.name = name;
            this.selection = selection;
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

        public LoadoutSelection getSelection() {
            return selection;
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
