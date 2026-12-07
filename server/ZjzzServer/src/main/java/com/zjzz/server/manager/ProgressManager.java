package com.zjzz.server.manager;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.ProgressActionResponse;
import com.zjzz.server.model.ProgressResponse;
import com.zjzz.server.model.WalletResponse;
import com.zjzz.server.repository.PlayerRepository;
import com.zjzz.server.repository.ProgressRepository;
import com.zjzz.server.repository.WalletRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class ProgressManager {

    private static final int MAX_LEVEL = 8;
    private static final int SUPPLY_COOLDOWN_SECONDS = 180;

    private final PlayerRepository players;
    private final WalletRepository wallets;
    private final ProgressRepository progress;

    public ProgressManager(
            PlayerRepository players,
            WalletRepository wallets,
            ProgressRepository progress
    ) {
        this.players = players;
        this.wallets = wallets;
        this.progress = progress;
    }

    @Transactional
    public ProgressResponse load(long playerId) {
        requirePlayer(playerId);
        progress.ensure(playerId);
        ProgressRepository.Snapshot snapshot = progress.load(playerId);
        return response(playerId, snapshot);
    }

    @Transactional
    public ProgressActionResponse repair(long playerId) {
        requirePlayer(playerId);
        ProgressRepository.Snapshot snapshot = progress.load(playerId);
        if (snapshot.getHullCondition() >= 100) {
            return action(playerId, snapshot, "主机甲状态完好，无需维修");
        }
        long cost = (100L - snapshot.getHullCondition()) * 2L;
        debitOrThrow(playerId, cost, 0, "维修主机甲");
        String reference = "repair-" + UUID.randomUUID();
        addLedger(playerId, -cost, 0, "REPAIR", reference);
        Instant now = Instant.now();
        progress.update(
                playerId,
                snapshot.getLevel(),
                snapshot.getXp(),
                100,
                snapshot.getMainProgress(),
                snapshot.getArenaRating(),
                snapshot.getSupplyReadyAt()
        );
        return action(playerId, progress.load(playerId), "维修完成，主机甲恢复至 100%");
    }

    @Transactional
    public ProgressActionResponse upgrade(long playerId) {
        requirePlayer(playerId);
        ProgressRepository.Snapshot snapshot = progress.load(playerId);
        if (snapshot.getLevel() >= MAX_LEVEL) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "COMMANDER_MAX_LEVEL",
                    "指挥等级已达到上限"
            );
        }
        long metal = 60L + snapshot.getLevel() * 40L;
        long crystal = 1L + snapshot.getLevel();
        debitOrThrow(playerId, metal, crystal, "升级指挥核心");
        String reference = "upgrade-" + UUID.randomUUID();
        addLedger(playerId, -metal, -crystal, "COMMANDER_UPGRADE", reference);
        progress.update(
                playerId,
                snapshot.getLevel() + 1,
                snapshot.getXp(),
                snapshot.getHullCondition(),
                snapshot.getMainProgress(),
                snapshot.getArenaRating(),
                snapshot.getSupplyReadyAt()
        );
        return action(
                playerId,
                progress.load(playerId),
                "指挥核心升级完成，战斗属性获得永久加成"
        );
    }

    @Transactional
    public ProgressActionResponse claimSupply(long playerId) {
        requirePlayer(playerId);
        ProgressRepository.Snapshot snapshot = progress.load(playerId);
        Instant now = Instant.now();
        if (snapshot.getSupplyReadyAt().isAfter(now)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SUPPLY_NOT_READY",
                    "补给尚未完成生产"
            );
        }
        long metal = 25L + snapshot.getLevel() * 5L;
        long crystal = 1L;
        wallets.credit(playerId, metal, crystal);
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        String reference = "supply-" + UUID.randomUUID();
        wallets.addLedger(
                playerId,
                "METAL",
                metal,
                wallet.getMetal(),
                "SUPPLY_CLAIM",
                "SUPPLY",
                reference
        );
        wallets.addLedger(
                playerId,
                "CRYSTAL",
                crystal,
                wallet.getCrystal(),
                "SUPPLY_CLAIM",
                "SUPPLY",
                reference
        );
        Instant readyAt = now.plusSeconds(SUPPLY_COOLDOWN_SECONDS);
        progress.update(
                playerId,
                snapshot.getLevel(),
                snapshot.getXp(),
                snapshot.getHullCondition(),
                snapshot.getMainProgress(),
                snapshot.getArenaRating(),
                readyAt
        );
        return action(
                playerId,
                progress.load(playerId),
                "补给已入库，下一批将在三分钟后完成"
        );
    }

    @Transactional
    public void recordBattle(
            long playerId,
            String stageId,
            String result,
            long durationMs
    ) {
        ProgressRepository.Snapshot snapshot = progress.load(playerId);
        boolean victory = "VICTORY".equals(result);
        int xp = snapshot.getXp() + (victory ? 45 : 15);
        int level = snapshot.getLevel();
        while (level < MAX_LEVEL && xp >= xpToNext(level)) {
            xp -= xpToNext(level);
            level += 1;
        }
        int hull = Math.max(
                5,
                snapshot.getHullCondition() - (victory ? 8 : 18)
        );
        int mainGain = stageId.startsWith("p1-arena-")
                ? (victory ? 8 : 3)
                : stageId.startsWith("p1-") ? (victory ? 25 : 6)
                : (victory ? 12 : 3);
        int ratingDelta = stageId.startsWith("p1-arena-")
                ? (victory ? 15 : -10)
                : 0;
        progress.update(
                playerId,
                level,
                xp,
                hull,
                Math.min(100, snapshot.getMainProgress() + mainGain),
                Math.max(0, snapshot.getArenaRating() + ratingDelta),
                snapshot.getSupplyReadyAt()
        );
        progress.recordStage(playerId, stageId, result, durationMs);
    }

    private ProgressActionResponse action(
            long playerId,
            ProgressRepository.Snapshot snapshot,
            String message
    ) {
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        return new ProgressActionResponse(
                new WalletResponse(
                        wallet.getMetal(),
                        wallet.getCrystal(),
                        wallet.getVersion()
                ),
                response(playerId, snapshot),
                message
        );
    }

    private ProgressResponse response(
            long playerId,
            ProgressRepository.Snapshot snapshot
    ) {
        return new ProgressResponse(
                snapshot.getLevel(),
                snapshot.getXp(),
                xpToNext(snapshot.getLevel()),
                snapshot.getHullCondition(),
                snapshot.getMainProgress(),
                snapshot.getArenaRating(),
                snapshot.getSupplyReadyAt(),
                progress.loadStages(playerId)
        );
    }

    private void debitOrThrow(
            long playerId,
            long metal,
            long crystal,
            String operation
    ) {
        if (wallets.debit(playerId, metal, crystal)) {
            return;
        }
        throw new ApiException(
                HttpStatus.CONFLICT,
                "RESOURCE_INSUFFICIENT",
                operation + "所需资源不足"
        );
    }

    private void addLedger(
            long playerId,
            long metal,
            long crystal,
            String reason,
            String reference
    ) {
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        wallets.addLedger(
                playerId,
                "METAL",
                metal,
                wallet.getMetal(),
                reason,
                "PROGRESS",
                reference
        );
        wallets.addLedger(
                playerId,
                "CRYSTAL",
                crystal,
                wallet.getCrystal(),
                reason,
                "PROGRESS",
                reference
        );
    }

    private void requirePlayer(long playerId) {
        if (players.findById(playerId) == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_TOKEN_INVALID",
                    "玩家不存在"
            );
        }
    }

    private int xpToNext(int level) {
        return 100 + level * 80;
    }
}
