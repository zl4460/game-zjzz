package com.zjzz.server.repository;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class PartGrowthRepository {

    private final JdbcTemplate jdbc;

    public PartGrowthRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int level(long playerId, String slotKey) {
        List<Integer> levels = jdbc.query(
                "SELECT level FROM player_hangar_slot_upgrade "
                        + "WHERE player_id = ? AND slot_key = ?",
                (result, index) -> result.getInt("level"),
                playerId,
                slotKey
        );
        return levels.isEmpty() ? 1 : levels.get(0);
    }

    public void upsertLevel(long playerId, String slotKey, int level) {
        int updated = jdbc.update(
                "UPDATE player_hangar_slot_upgrade SET level = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND slot_key = ?",
                level,
                playerId,
                slotKey
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_hangar_slot_upgrade "
                            + "(player_id, slot_key, level) VALUES (?, ?, ?)",
                    playerId,
                    slotKey,
                    level
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_hangar_slot_upgrade SET level = ?, "
                            + "updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND slot_key = ?",
                    level,
                    playerId,
                    slotKey
            );
        }
    }

    public Map<String, Map<Integer, String>> loadSockets(long playerId) {
        Map<String, Map<Integer, String>> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT part_def_id, socket_index, chip_item_id "
                        + "FROM player_part_sockets WHERE player_id = ? "
                        + "ORDER BY part_def_id, socket_index",
                resultSet -> {
                    String partId = resultSet.getString("part_def_id");
                    result.computeIfAbsent(partId, ignored -> new LinkedHashMap<>())
                            .put(
                                    resultSet.getInt("socket_index"),
                                    resultSet.getString("chip_item_id")
                            );
                },
                playerId
        );
        return result;
    }

    public String findSocket(long playerId, String partId, int socketIndex) {
        List<String> rows = jdbc.query(
                "SELECT chip_item_id FROM player_part_sockets "
                        + "WHERE player_id = ? AND part_def_id = ? AND socket_index = ?",
                (result, index) -> result.getString("chip_item_id"),
                playerId,
                partId,
                socketIndex
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public void upsertSocket(
            long playerId,
            String partId,
            int socketIndex,
            String chipItemId
    ) {
        int updated = jdbc.update(
                "UPDATE player_part_sockets SET chip_item_id = ?, "
                        + "updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND part_def_id = ? AND socket_index = ?",
                chipItemId,
                playerId,
                partId,
                socketIndex
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_part_sockets "
                            + "(player_id, part_def_id, socket_index, chip_item_id) "
                            + "VALUES (?, ?, ?, ?)",
                    playerId,
                    partId,
                    socketIndex,
                    chipItemId
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_part_sockets SET chip_item_id = ?, "
                            + "updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND part_def_id = ? AND socket_index = ?",
                    chipItemId,
                    playerId,
                    partId,
                    socketIndex
            );
        }
    }

    public void deleteSocket(long playerId, String partId, int socketIndex) {
        jdbc.update(
                "DELETE FROM player_part_sockets "
                        + "WHERE player_id = ? AND part_def_id = ? AND socket_index = ?",
                playerId,
                partId,
                socketIndex
        );
    }
}
