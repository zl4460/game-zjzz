package com.zjzz.server.repository;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class ItemInventoryRepository {

    private final JdbcTemplate jdbc;

    public ItemInventoryRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Integer> load(long playerId) {
        Map<String, Integer> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT item_id, quantity FROM player_item_inventory "
                        + "WHERE player_id = ? ORDER BY item_id",
                resultSet -> {
                    result.put(
                            resultSet.getString("item_id"),
                            resultSet.getInt("quantity")
                    );
                },
                playerId
        );
        return result;
    }

    public int quantity(long playerId, String itemId) {
        List<Integer> values = jdbc.query(
                "SELECT quantity FROM player_item_inventory "
                        + "WHERE player_id = ? AND item_id = ?",
                (result, index) -> result.getInt("quantity"),
                playerId,
                itemId
        );
        return values.isEmpty() ? 0 : values.get(0);
    }

    public boolean debit(long playerId, String itemId, int amount) {
        if (amount <= 0) {
            return true;
        }
        return jdbc.update(
                "UPDATE player_item_inventory "
                        + "SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND item_id = ? AND quantity >= ?",
                amount,
                playerId,
                itemId,
                amount
        ) > 0;
    }

    public void credit(long playerId, String itemId, int amount) {
        if (amount <= 0) {
            return;
        }
        int updated = jdbc.update(
                "UPDATE player_item_inventory "
                        + "SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND item_id = ?",
                amount,
                playerId,
                itemId
        );
        if (updated > 0) {
            return;
        }
        try {
            jdbc.update(
                    "INSERT INTO player_item_inventory "
                            + "(player_id, item_id, quantity) VALUES (?, ?, ?)",
                    playerId,
                    itemId,
                    amount
            );
        } catch (DuplicateKeyException ignored) {
            jdbc.update(
                    "UPDATE player_item_inventory "
                            + "SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP(3) "
                            + "WHERE player_id = ? AND item_id = ?",
                    amount,
                    playerId,
                    itemId
            );
        }
    }
}
