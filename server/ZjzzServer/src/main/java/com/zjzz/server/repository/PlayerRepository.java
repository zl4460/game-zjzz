package com.zjzz.server.repository;

import com.zjzz.server.manager.CatalogManager;
import com.zjzz.server.model.ItemDefinition;
import com.zjzz.server.model.PartDefinition;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Repository
public class PlayerRepository {

    private static final long STARTER_METAL = 600L;
    private static final long STARTER_CRYSTAL = 20L;

    private final JdbcTemplate jdbc;
    private final CatalogManager catalog;

    public PlayerRepository(JdbcTemplate jdbc, CatalogManager catalog) {
        this.jdbc = jdbc;
        this.catalog = catalog;
    }

    public PlayerRecord findOrCreate(String openid, String nickname) {
        PlayerRecord existing = findByOpenId(openid);
        if (existing != null) {
            jdbc.update(
                    "UPDATE player SET nickname = ?, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ?",
                    nickname,
                    existing.getId()
            );
            ensureWallet(existing.getId());
            seedInventory(existing.getId());
            seedStarterItems(existing.getId());
            return new PlayerRecord(
                    existing.getId(),
                    existing.getOpenid(),
                    nickname,
                    existing.getStatus()
            );
        }

        KeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO player (openid, nickname) VALUES (?, ?)",
                    new String[]{"id"}
            );
            statement.setString(1, openid);
            statement.setString(2, nickname);
            return statement;
        }, keys);
        Number id = keys.getKey();
        if (id == null) {
            throw new IllegalStateException("创建玩家后未返回玩家 ID");
        }
        ensureWallet(id.longValue());
        seedInventory(id.longValue());
        seedStarterItems(id.longValue());
        return findById(id.longValue());
    }

    public PlayerRecord findById(long playerId) {
        List<PlayerRecord> rows = jdbc.query(
                "SELECT id, openid, nickname, status FROM player WHERE id = ?",
                (result, index) -> new PlayerRecord(
                        result.getLong("id"),
                        result.getString("openid"),
                        result.getString("nickname"),
                        result.getString("status")
                ),
                playerId
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    public WalletSnapshot loadWallet(long playerId) {
        return jdbc.queryForObject(
                "SELECT metal, crystal, version FROM player_wallet WHERE player_id = ?",
                (result, index) -> new WalletSnapshot(
                        result.getLong("metal"),
                        result.getLong("crystal"),
                        result.getLong("version")
                ),
                playerId
        );
    }

    public Map<String, Integer> loadInventory(long playerId) {
        Map<String, Integer> result = new LinkedHashMap<>();
        jdbc.query(
                "SELECT part_def_id, quantity FROM player_part_inventory "
                        + "WHERE player_id = ? ORDER BY part_def_id",
                resultSet -> {
                    result.put(
                            resultSet.getString("part_def_id"),
                            resultSet.getInt("quantity")
                    );
                },
                playerId
        );
        return result;
    }

    public Set<String> loadOwnedPartIds(long playerId) {
        Map<String, Integer> inventory = loadInventory(playerId);
        inventory.entrySet().removeIf(entry -> entry.getValue() <= 0);
        return inventory.keySet();
    }

    private PlayerRecord findByOpenId(String openid) {
        List<PlayerRecord> rows = jdbc.query(
                "SELECT id, openid, nickname, status FROM player WHERE openid = ?",
                (result, index) -> new PlayerRecord(
                        result.getLong("id"),
                        result.getString("openid"),
                        result.getString("nickname"),
                        result.getString("status")
                ),
                openid
        );
        return rows.isEmpty() ? null : rows.get(0);
    }

    private void ensureWallet(long playerId) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_wallet WHERE player_id = ?",
                Integer.class,
                playerId
        );
        if (count == null || count == 0) {
            jdbc.update(
                    "INSERT INTO player_wallet (player_id, metal, crystal, version) "
                            + "VALUES (?, ?, ?, 0)",
                    playerId,
                    STARTER_METAL,
                    STARTER_CRYSTAL
            );
        }
    }

    private void seedInventory(long playerId) {
        for (PartDefinition part : catalog.catalog().getParts()) {
            Integer count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM player_part_inventory "
                            + "WHERE player_id = ? AND part_def_id = ?",
                    Integer.class,
                    playerId,
                    part.getId()
            );
            if (count != null && count > 0) {
                continue;
            }
            try {
                jdbc.update(
                        "INSERT INTO player_part_inventory "
                                + "(player_id, part_def_id, quantity) VALUES (?, ?, 1)",
                        playerId,
                        part.getId()
                );
            } catch (org.springframework.dao.DuplicateKeyException ignored) {
                // 并发首次登录时另一方已经补齐该部件。
            }
        }
    }

    private void seedStarterItems(long playerId) {
        for (ItemDefinition item : catalog.itemCatalog().getItems()) {
            int quantity = item.getStarterQuantity();
            if (quantity <= 0) {
                continue;
            }
            Integer count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM player_item_inventory "
                            + "WHERE player_id = ? AND item_id = ?",
                    Integer.class,
                    playerId,
                    item.getId()
            );
            if (count != null && count > 0) {
                continue;
            }
            try {
                jdbc.update(
                        "INSERT INTO player_item_inventory "
                                + "(player_id, item_id, quantity) VALUES (?, ?, ?)",
                        playerId,
                        item.getId(),
                        quantity
                );
            } catch (org.springframework.dao.DuplicateKeyException ignored) {
                // 并发首次登录时另一方已经补齐 starter item。
            }
        }
    }

    public static class PlayerRecord {
        private final long id;
        private final String openid;
        private final String nickname;
        private final String status;

        public PlayerRecord(long id, String openid, String nickname, String status) {
            this.id = id;
            this.openid = openid;
            this.nickname = nickname;
            this.status = status;
        }

        public long getId() {
            return id;
        }

        public String getOpenid() {
            return openid;
        }

        public String getNickname() {
            return nickname;
        }

        public String getStatus() {
            return status;
        }
    }

    public static class WalletSnapshot {
        private final long metal;
        private final long crystal;
        private final long version;

        public WalletSnapshot(long metal, long crystal, long version) {
            this.metal = metal;
            this.crystal = crystal;
            this.version = version;
        }

        public long getMetal() {
            return metal;
        }

        public long getCrystal() {
            return crystal;
        }

        public long getVersion() {
            return version;
        }
    }
}
