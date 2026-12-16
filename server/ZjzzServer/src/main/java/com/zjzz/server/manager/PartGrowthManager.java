package com.zjzz.server.manager;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.ChipDefinition;
import com.zjzz.server.model.PartActionResponse;
import com.zjzz.server.model.PartDefinition;
import com.zjzz.server.model.PartGrowthSnapshot;
import com.zjzz.server.model.PartUpgradeCost;
import com.zjzz.server.model.WalletResponse;
import com.zjzz.server.repository.ItemInventoryRepository;
import com.zjzz.server.repository.PartGrowthRepository;
import com.zjzz.server.repository.PlayerRepository;
import com.zjzz.server.repository.WalletRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class PartGrowthManager {

    private final CatalogManager catalog;
    private final PlayerRepository players;
    private final WalletRepository wallets;
    private final ItemInventoryRepository items;
    private final PartGrowthRepository growth;

    public PartGrowthManager(
            CatalogManager catalog,
            PlayerRepository players,
            WalletRepository wallets,
            ItemInventoryRepository items,
            PartGrowthRepository growth
    ) {
        this.catalog = catalog;
        this.players = players;
        this.wallets = wallets;
        this.items = items;
        this.growth = growth;
    }

    public PartGrowthSnapshot loadSnapshot(long playerId) {
        Map<String, Integer> levels = new LinkedHashMap<>();
        for (PartDefinition part : catalog.catalog().getParts()) {
            levels.put(part.getId(), growth.level(playerId, part.getId()));
        }
        return new PartGrowthSnapshot(levels, growth.loadSockets(playerId));
    }

    @Transactional
    public PartActionResponse upgrade(long playerId, String partId) {
        PartDefinition part = requireOwnedPart(playerId, partId);
        int currentLevel = growth.level(playerId, partId);
        if (currentLevel >= PartGrowthRules.MAX_PART_LEVEL) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PART_LEVEL_MAX",
                    part.getName() + "已达到最高等级"
            );
        }
        int targetLevel = currentLevel + 1;
        PartUpgradeCost cost = PartGrowthRules.upgradeCost(targetLevel);
        if (cost == null) {
            throw new IllegalStateException("缺少部件强化费用配置");
        }
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        int chips = items.quantity(
                playerId,
                PartGrowthRules.CALIBRATION_CHIP_ID
        );
        if (wallet.getMetal() < cost.getMetal()
                || wallet.getCrystal() < cost.getCrystal()
                || chips < cost.getCalibrationChips()) {
            throw insufficient(
                    cost,
                    wallet,
                    chips
            );
        }
        if (!wallets.debit(
                playerId,
                cost.getMetal(),
                cost.getCrystal()
        ) || !items.debit(
                playerId,
                PartGrowthRules.CALIBRATION_CHIP_ID,
                cost.getCalibrationChips()
        )) {
            throw insufficient(
                    cost,
                    wallet,
                    chips
            );
        }
        growth.upsertLevel(playerId, partId, targetLevel);
        String reference = "part-upgrade-" + UUID.randomUUID();
        PlayerRepository.WalletSnapshot after = players.loadWallet(playerId);
        wallets.addLedger(
                playerId,
                "METAL",
                -cost.getMetal(),
                after.getMetal(),
                "PART_UPGRADE",
                "PART",
                reference
        );
        wallets.addLedger(
                playerId,
                "CRYSTAL",
                -cost.getCrystal(),
                after.getCrystal(),
                "PART_UPGRADE",
                "PART",
                reference
        );
        int chipsAfter = items.quantity(
                playerId,
                PartGrowthRules.CALIBRATION_CHIP_ID
        );
        wallets.addLedger(
                playerId,
                "CALIBRATION_CHIP",
                -cost.getCalibrationChips(),
                chipsAfter,
                "PART_UPGRADE",
                "PART",
                reference
        );
        return response(
                playerId,
                part.getName() + "强化至 Lv." + targetLevel
        );
    }

    @Transactional
    public PartActionResponse equipChip(
            long playerId,
            String partId,
            int socketIndex,
            String chipId
    ) {
        PartDefinition part = requireOwnedPart(playerId, partId);
        requireSocketIndex(socketIndex);
        int level = growth.level(playerId, partId);
        int unlockLevel = PartGrowthRules.socketUnlockLevel(socketIndex);
        if (level < unlockLevel) {
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("requiredLevel", unlockLevel);
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SOCKET_LOCKED",
                    "芯片槽尚未解锁",
                    details
            );
        }
        ChipDefinition chip = PartGrowthRules.chip(chipId);
        if (chip == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "CHIP_NOT_FOUND",
                    "芯片不存在"
            );
        }
        if (!PartGrowthRules.acceptsChip(part, chip)) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "CHIP_TYPE_MISMATCH",
                    "当前部件槽位不支持该类型芯片"
            );
        }
        String existing = growth.findSocket(playerId, partId, socketIndex);
        if (chipId.equals(existing)) {
            return response(playerId, "该芯片已嵌入当前芯片槽");
        }
        if (!items.debit(playerId, chipId, 1)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "CHIP_NOT_OWNED",
                    "芯片库存不足"
            );
        }
        if (existing != null) {
            items.credit(playerId, existing, 1);
        }
        growth.upsertSocket(playerId, partId, socketIndex, chipId);
        return response(playerId, "已嵌入 " + chip.getName());
    }

    @Transactional
    public PartActionResponse removeChip(
            long playerId,
            String partId,
            int socketIndex
    ) {
        requireOwnedPart(playerId, partId);
        requireSocketIndex(socketIndex);
        String existing = growth.findSocket(playerId, partId, socketIndex);
        if (existing == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SOCKET_EMPTY",
                    "芯片槽为空"
            );
        }
        items.credit(playerId, existing, 1);
        growth.deleteSocket(playerId, partId, socketIndex);
        ChipDefinition chip = PartGrowthRules.chip(existing);
        return response(
                playerId,
                "已卸下 " + (chip == null ? existing : chip.getName())
        );
    }

    private PartActionResponse response(long playerId, String message) {
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        PartGrowthSnapshot snapshot = loadSnapshot(playerId);
        return new PartActionResponse(
                new WalletResponse(
                        wallet.getMetal(),
                        wallet.getCrystal(),
                        wallet.getVersion()
                ),
                items.load(playerId),
                snapshot.getPartLevels(),
                snapshot.getPartSockets(),
                message
        );
    }

    private PartDefinition requireOwnedPart(long playerId, String partId) {
        PartDefinition part = catalog.find(partId);
        if (part == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "PART_NOT_FOUND",
                    "部件不存在"
            );
        }
        if (!players.loadOwnedPartIds(playerId).contains(partId)) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PART_NOT_OWNED",
                    "未拥有该部件"
            );
        }
        return part;
    }

    private void requireSocketIndex(int socketIndex) {
        if (PartGrowthRules.socketUnlockLevel(socketIndex) < 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "SOCKET_INDEX_INVALID",
                    "芯片槽序号必须是 0 或 1"
            );
        }
    }

    private ApiException insufficient(
            PartUpgradeCost cost,
            PlayerRepository.WalletSnapshot wallet,
            int chips
    ) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("requiredMetal", cost.getMetal());
        details.put("requiredCrystal", cost.getCrystal());
        details.put("requiredCalibrationChips", cost.getCalibrationChips());
        details.put("availableMetal", wallet.getMetal());
        details.put("availableCrystal", wallet.getCrystal());
        details.put("availableCalibrationChips", chips);
        return new ApiException(
                HttpStatus.CONFLICT,
                "RESOURCE_INSUFFICIENT",
                "部件强化所需资源不足",
                details
        );
    }
}
