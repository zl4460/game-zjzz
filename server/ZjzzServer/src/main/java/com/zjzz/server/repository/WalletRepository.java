package com.zjzz.server.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class WalletRepository {

    private final JdbcTemplate jdbc;

    public WalletRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void credit(long playerId, long metal, long crystal) {
        jdbc.update(
                "UPDATE player_wallet SET metal = metal + ?, crystal = crystal + ?, "
                        + "version = version + 1, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ?",
                metal,
                crystal,
                playerId
        );
    }

    public boolean debit(long playerId, long metal, long crystal) {
        return jdbc.update(
                "UPDATE player_wallet SET metal = metal - ?, crystal = crystal - ?, "
                        + "version = version + 1, updated_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ? AND metal >= ? AND crystal >= ?",
                metal,
                crystal,
                playerId,
                metal,
                crystal
        ) > 0;
    }

    public void addLedger(
            long playerId,
            String resourceType,
            long delta,
            long balanceAfter,
            String reason,
            String referenceType,
            String referenceId
    ) {
        if (delta == 0) {
            return;
        }
        jdbc.update(
                "INSERT INTO resource_ledger "
                        + "(player_id, resource_type, delta, balance_after, reason, "
                        + "ref_type, ref_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                playerId,
                resourceType,
                delta,
                balanceAfter,
                reason,
                referenceType,
                referenceId
        );
    }
}
