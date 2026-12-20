package com.zjzz.server.manager;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.ArmorDefinition;
import com.zjzz.server.model.ArmorWeaponDefinition;
import com.zjzz.server.model.LoadoutBlueprintResponse;
import com.zjzz.server.model.LoadoutBlueprintSaveRequest;
import com.zjzz.server.model.LoadoutChipDefinition;
import com.zjzz.server.model.LoadoutCompatibilityIssue;
import com.zjzz.server.model.LoadoutEffectiveStats;
import com.zjzz.server.model.LoadoutGrowthSnapshot;
import com.zjzz.server.model.LoadoutSelection;
import com.zjzz.server.model.LoadoutStateResponse;
import com.zjzz.server.model.LoadoutUpgradeCost;
import com.zjzz.server.model.WalletResponse;
import com.zjzz.server.repository.ItemInventoryRepository;
import com.zjzz.server.repository.LoadoutRepository;
import com.zjzz.server.repository.PlayerRepository;
import com.zjzz.server.repository.WalletRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class LoadoutManager {

    private static final String DEFAULT_BLUEPRINT_NAME = "P1 两槽位主机甲";
    private static final String CALIBRATION_CHIP_ID = "calibration_chip";

    private final LoadoutCatalogManager catalog;
    private final LoadoutRepository loadouts;
    private final PlayerRepository players;
    private final WalletRepository wallets;
    private final ItemInventoryRepository items;
    private final LoadoutUnlockManager unlocks;

    public LoadoutManager(
            LoadoutCatalogManager catalog,
            LoadoutRepository loadouts,
            PlayerRepository players,
            WalletRepository wallets,
            ItemInventoryRepository items,
            LoadoutUnlockManager unlocks
    ) {
        this.catalog = catalog;
        this.loadouts = loadouts;
        this.players = players;
        this.wallets = wallets;
        this.items = items;
        this.unlocks = unlocks;
    }

    @Transactional
    public LoadoutStateResponse loadState(long playerId) {
        return state(playerId, null);
    }

    @Transactional
    public LoadoutStateResponse saveBlueprint(
            long playerId,
            long blueprintId,
            long expectedVersion,
            LoadoutBlueprintSaveRequest request
    ) {
        requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        LoadoutRepository.StoredBlueprint existing = loadouts.findById(
                playerId,
                blueprintId
        );
        if (existing == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "LOADOUT_BLUEPRINT_NOT_FOUND",
                    "两槽位蓝图不存在或不属于当前玩家"
            );
        }
        if (request == null || request.getSelection() == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LOADOUT_BLUEPRINT_REQUEST_INVALID",
                    "蓝图名称和装甲/武器选择不能为空"
            );
        }
        requireConfigVersion(request.getConfigVersion());
        String name = request.getName() == null
                ? ""
                : request.getName().trim();
        if (name.isEmpty() || name.length() > 64) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LOADOUT_BLUEPRINT_REQUEST_INVALID",
                    "蓝图名称不能为空且不能超过 64 个字符"
            );
        }
        LoadoutSelection selection = copySelection(request.getSelection());
        LoadoutUnlockManager.Access access = unlocks.load(playerId);
        requireUnlockedSelection(selection, access);
        LoadoutEffectiveStats stats = requireValidStats(
                selection,
                growth(playerId)
        );
        boolean updated = loadouts.update(
                playerId,
                blueprintId,
                expectedVersion,
                name,
                catalog.catalog().getVersion(),
                selection,
                stats
        );
        if (!updated) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_BLUEPRINT_VERSION_CONFLICT",
                    "蓝图已被其他请求更新"
            );
        }
        return state(playerId, "两槽位蓝图层已保存");
    }

    @Transactional
    public LoadoutStateResponse upgrade(long playerId, String slot) {
        requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        requireSlot(slot);
        int currentLevel = loadouts.level(playerId, slot);
        if (currentLevel >= LoadoutRules.MAX_LEVEL) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_LEVEL_LIMIT",
                    "共享强化已达到安全等级上限"
            );
        }
        int targetLevel = currentLevel + 1;
        LoadoutUpgradeCost cost = LoadoutRules.upgradeCost(targetLevel);
        if (cost == null) {
            throw new IllegalStateException("缺少两槽位强化费用配置");
        }
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        int calibrationChips = items.quantity(
                playerId,
                CALIBRATION_CHIP_ID
        );
        if (wallet.getMetal() < cost.getMetal()
                || wallet.getCrystal() < cost.getCrystal()
                || calibrationChips < cost.getCalibrationChips()) {
            throw insufficientUpgrade(
                    cost,
                    wallet,
                    calibrationChips
            );
        }
        if (!wallets.debit(
                playerId,
                cost.getMetal(),
                cost.getCrystal()
        ) || !items.debit(
                playerId,
                CALIBRATION_CHIP_ID,
                cost.getCalibrationChips()
        )) {
            throw insufficientUpgrade(
                    cost,
                    wallet,
                    calibrationChips
            );
        }
        loadouts.upsertLevel(playerId, slot, targetLevel);
        String reference = "loadout-upgrade-" + UUID.randomUUID();
        PlayerRepository.WalletSnapshot after = players.loadWallet(playerId);
        wallets.addLedger(
                playerId,
                "METAL",
                -cost.getMetal(),
                after.getMetal(),
                "LOADOUT_UPGRADE",
                "LOADOUT_SLOT",
                reference
        );
        wallets.addLedger(
                playerId,
                "CRYSTAL",
                -cost.getCrystal(),
                after.getCrystal(),
                "LOADOUT_UPGRADE",
                "LOADOUT_SLOT",
                reference
        );
        wallets.addLedger(
                playerId,
                "CALIBRATION_CHIP",
                -cost.getCalibrationChips(),
                items.quantity(playerId, CALIBRATION_CHIP_ID),
                "LOADOUT_UPGRADE",
                "LOADOUT_SLOT",
                reference
        );
        return state(
                playerId,
                slotLabel(slot) + "共享强化至 Lv." + targetLevel
        );
    }

    @Transactional
    public LoadoutStateResponse equipChip(
            long playerId,
            String itemId,
            int socketIndex,
            String chipId
    ) {
        requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        String slot = equipmentSlot(itemId);
        requireSocketIndex(socketIndex);
        int level = loadouts.level(playerId, slot);
        int unlockLevel = LoadoutRules.socketUnlockLevel(socketIndex);
        if (level < unlockLevel) {
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("requiredLevel", unlockLevel);
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_SOCKET_LOCKED",
                    "芯片槽尚未解锁",
                    details
            );
        }
        LoadoutChipDefinition chip = LoadoutRules.chip(chipId);
        if (chip == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "LOADOUT_CHIP_NOT_FOUND",
                    "芯片不存在"
            );
        }
        if (!slot.equals(chip.getSlot())) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "LOADOUT_CHIP_TYPE_MISMATCH",
                    "当前装备不接受该类型芯片"
            );
        }
        String existing = loadouts.findSocket(
                playerId,
                itemId,
                socketIndex
        );
        if (chip.getId().equals(existing)) {
            return state(playerId, "该芯片已嵌入当前芯片槽");
        }
        if (!loadouts.debitChip(playerId, chip.getId(), 1)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_CHIP_NOT_OWNED",
                    "芯片库存不足"
            );
        }
        if (existing != null) {
            loadouts.creditChip(playerId, existing, 1);
        }
        loadouts.upsertSocket(
                playerId,
                itemId,
                socketIndex,
                chip.getId()
        );
        return state(
                playerId,
                (existing == null ? "已嵌入 " : "已替换为 ") + chip.getName()
        );
    }

    @Transactional
    public LoadoutStateResponse removeChip(
            long playerId,
            String itemId,
            int socketIndex
    ) {
        requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        equipmentSlot(itemId);
        requireSocketIndex(socketIndex);
        String existing = loadouts.findSocket(
                playerId,
                itemId,
                socketIndex
        );
        if (existing == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_SOCKET_EMPTY",
                    "芯片槽为空"
            );
        }
        loadouts.creditChip(playerId, existing, 1);
        loadouts.deleteSocket(playerId, itemId, socketIndex);
        LoadoutChipDefinition chip = LoadoutRules.chip(existing);
        return state(
                playerId,
                "已卸下 " + (chip == null ? existing : chip.getName())
        );
    }

    @Transactional
    public LoadoutBattleContext loadForBattle(long playerId) {
        requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        LoadoutUnlockManager.Access access = unlocks.load(playerId);
        LoadoutRepository.StoredBlueprint blueprint = ensureAccessibleBlueprint(
                playerId,
                access
        );
        LoadoutGrowthSnapshot growth = growth(playerId);
        LoadoutEffectiveStats stats = requireValidStats(
                blueprint.getSelection(),
                growth
        );
        return new LoadoutBattleContext(blueprint, growth, stats);
    }

    public void requireConfigVersion(String configVersion) {
        if (configVersion != null
                && configVersion.equals(catalog.catalog().getVersion())) {
            return;
        }
        throw new ApiException(
                HttpStatus.CONFLICT,
                "CONFIG_VERSION_MISMATCH",
                "客户端两槽位装备配置版本与服务端不一致"
        );
    }

    private LoadoutStateResponse state(long playerId, String message) {
        PlayerRepository.PlayerRecord player = requireLockedPlayer(playerId);
        ensureStarterChips(playerId);
        LoadoutUnlockManager.Access access = unlocks.load(playerId);
        LoadoutRepository.StoredBlueprint blueprint = ensureAccessibleBlueprint(
                playerId,
                access
        );
        LoadoutGrowthSnapshot growth = growth(playerId);
        LoadoutEffectiveStats stats = requireValidStats(
                blueprint.getSelection(),
                growth
        );
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        return new LoadoutStateResponse(
                player.getId(),
                player.getNickname(),
                catalog.catalog().getVersion(),
                new WalletResponse(
                        wallet.getMetal(),
                        wallet.getCrystal(),
                        wallet.getVersion()
                ),
                items.quantity(playerId, CALIBRATION_CHIP_ID),
                loadouts.loadChipInventory(playerId),
                access.getUnlockedItemIds(),
                access.getLockedReasons(),
                new LoadoutBlueprintResponse(
                        blueprint.getId(),
                        blueprint.getName(),
                        blueprint.getConfigVersion(),
                        blueprint.getVersion(),
                        copySelection(blueprint.getSelection()),
                        growth,
                        stats,
                        blueprint.getUpdatedAt()
                ),
                message
        );
    }

    private LoadoutRepository.StoredBlueprint ensureDefaultBlueprint(
            long playerId
    ) {
        LoadoutRepository.StoredBlueprint existing = loadouts.findByPlayer(
                playerId
        );
        if (existing != null) {
            return existing;
        }
        List<ArmorDefinition> armors = catalog.catalog().getArmors();
        List<ArmorWeaponDefinition> weapons = catalog.catalog().getWeapons();
        if (armors.isEmpty() || weapons.isEmpty()) {
            throw new IllegalStateException("两槽位装备目录缺少默认装备");
        }
        LoadoutSelection selection = new LoadoutSelection(
                armors.get(0).getId(),
                weapons.get(0).getId()
        );
        LoadoutEffectiveStats stats = requireValidStats(
                selection,
                defaultGrowth()
        );
        return loadouts.create(
                playerId,
                DEFAULT_BLUEPRINT_NAME,
                catalog.catalog().getVersion(),
                selection,
                stats
        );
    }

    private LoadoutRepository.StoredBlueprint ensureAccessibleBlueprint(
            long playerId,
            LoadoutUnlockManager.Access access
    ) {
        LoadoutRepository.StoredBlueprint blueprint = ensureDefaultBlueprint(
                playerId
        );
        if (access.isUnlocked(blueprint.getSelection().getArmorId())
                && access.isUnlocked(
                blueprint.getSelection().getWeaponId()
        )) {
            return blueprint;
        }
        LoadoutSelection starter = new LoadoutSelection(
                "armor-track-test",
                "weapon-cannon-test"
        );
        LoadoutEffectiveStats stats = requireValidStats(
                starter,
                growth(playerId)
        );
        boolean updated = loadouts.update(
                playerId,
                blueprint.getId(),
                blueprint.getVersion(),
                blueprint.getName(),
                catalog.catalog().getVersion(),
                starter,
                stats
        );
        if (!updated) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_BLUEPRINT_VERSION_CONFLICT",
                    "装备权限变更时蓝图已被其他请求更新"
            );
        }
        return loadouts.findById(playerId, blueprint.getId());
    }

    private void requireUnlockedSelection(
            LoadoutSelection selection,
            LoadoutUnlockManager.Access access
    ) {
        requireUnlockedItem(
                selection == null ? null : selection.getArmorId(),
                access
        );
        requireUnlockedItem(
                selection == null ? null : selection.getWeaponId(),
                access
        );
    }

    private void requireUnlockedItem(
            String itemId,
            LoadoutUnlockManager.Access access
    ) {
        if (itemId == null || access.isUnlocked(itemId)) {
            return;
        }
        String reason = access.lockedReason(itemId);
        if (reason == null) {
            return;
        }
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("itemId", itemId);
        details.put("requirement", reason);
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "LOADOUT_EQUIPMENT_LOCKED",
                reason,
                details
        );
    }

    private LoadoutGrowthSnapshot growth(long playerId) {
        Map<String, Integer> levels = loadouts.loadLevels(playerId);
        levels.putIfAbsent(LoadoutRules.SLOT_ARMOR, 1);
        levels.putIfAbsent(LoadoutRules.SLOT_WEAPON, 1);
        LoadoutGrowthSnapshot growth = new LoadoutGrowthSnapshot();
        growth.setSlotLevels(levels);
        growth.setItemSockets(loadouts.loadSockets(playerId));
        return growth;
    }

    private LoadoutGrowthSnapshot defaultGrowth() {
        Map<String, Integer> levels = new LinkedHashMap<>();
        levels.put(LoadoutRules.SLOT_ARMOR, 1);
        levels.put(LoadoutRules.SLOT_WEAPON, 1);
        LoadoutGrowthSnapshot growth = new LoadoutGrowthSnapshot();
        growth.setSlotLevels(levels);
        growth.setItemSockets(new LinkedHashMap<>());
        return growth;
    }

    private LoadoutEffectiveStats requireValidStats(
            LoadoutSelection selection,
            LoadoutGrowthSnapshot growth
    ) {
        List<String> errors = new ArrayList<>();
        ArmorDefinition armor = selection == null
                ? null
                : catalog.findArmor(selection.getArmorId());
        ArmorWeaponDefinition weapon = selection == null
                ? null
                : catalog.findWeapon(selection.getWeaponId());
        if (armor == null) {
            errors.add("需要一个有效装甲才能出战");
        }
        if (weapon == null) {
            errors.add("需要一门有效武器才能出战");
        }
        if (!errors.isEmpty()) {
            throw invalidBlueprint(errors, new ArrayList<>());
        }
        LoadoutEffectiveStats stats = LoadoutRules.resolveStats(
                armor,
                weapon,
                growth
        );
        List<LoadoutCompatibilityIssue> issues = LoadoutRules.validateLoadout(
                armor,
                weapon,
                stats.getArmor()
        );
        if (!issues.isEmpty()) {
            for (LoadoutCompatibilityIssue issue : issues) {
                errors.add(issue.getMessage() + "；" + issue.getSuggestion());
            }
            throw invalidBlueprint(errors, issues);
        }
        return stats;
    }

    private ApiException invalidBlueprint(
            List<String> errors,
            List<LoadoutCompatibilityIssue> issues
    ) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("errors", errors);
        details.put("issues", issues);
        return new ApiException(
                HttpStatus.UNPROCESSABLE_ENTITY,
                "LOADOUT_BLUEPRINT_INVALID",
                "两槽位蓝图合法性校验失败",
                details
        );
    }

    private void ensureStarterChips(long playerId) {
        for (LoadoutChipDefinition chip : LoadoutRules.chips()) {
            if (LoadoutRules.QUALITY_STANDARD.equals(chip.getQuality())) {
                loadouts.ensureStarterChip(playerId, chip.getId(), 2);
            }
        }
    }

    private String equipmentSlot(String itemId) {
        if (catalog.findArmor(itemId) != null) {
            return LoadoutRules.SLOT_ARMOR;
        }
        if (catalog.findWeapon(itemId) != null) {
            return LoadoutRules.SLOT_WEAPON;
        }
        throw new ApiException(
                HttpStatus.NOT_FOUND,
                "LOADOUT_EQUIPMENT_NOT_FOUND",
                "装备不存在"
        );
    }

    private void requireSlot(String slot) {
        if (!LoadoutRules.SLOT_ARMOR.equals(slot)
                && !LoadoutRules.SLOT_WEAPON.equals(slot)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LOADOUT_SLOT_INVALID",
                    "装备类别必须是 armor 或 weapon"
            );
        }
    }

    private void requireSocketIndex(int socketIndex) {
        if (LoadoutRules.socketUnlockLevel(socketIndex) < 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LOADOUT_SOCKET_INDEX_INVALID",
                    "芯片槽序号必须是 0 或 1"
            );
        }
    }

    private PlayerRepository.PlayerRecord requirePlayer(long playerId) {
        PlayerRepository.PlayerRecord player = players.findById(playerId);
        if (player == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_TOKEN_INVALID",
                    "玩家不存在"
            );
        }
        return player;
    }

    private PlayerRepository.PlayerRecord requireLockedPlayer(long playerId) {
        PlayerRepository.PlayerRecord player = requirePlayer(playerId);
        loadouts.lockPlayer(playerId);
        return player;
    }

    private ApiException insufficientUpgrade(
            LoadoutUpgradeCost cost,
            PlayerRepository.WalletSnapshot wallet,
            int calibrationChips
    ) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("requiredMetal", cost.getMetal());
        details.put("requiredCrystal", cost.getCrystal());
        details.put("requiredCalibrationChips", cost.getCalibrationChips());
        details.put("availableMetal", wallet.getMetal());
        details.put("availableCrystal", wallet.getCrystal());
        details.put(
                "availableCalibrationChips",
                calibrationChips
        );
        return new ApiException(
                HttpStatus.CONFLICT,
                "RESOURCE_INSUFFICIENT",
                "共享强化所需资源不足",
                details
        );
    }

    private LoadoutSelection copySelection(LoadoutSelection selection) {
        return new LoadoutSelection(
                selection == null ? null : selection.getArmorId(),
                selection == null ? null : selection.getWeaponId()
        );
    }

    private String slotLabel(String slot) {
        return LoadoutRules.SLOT_ARMOR.equals(slot) ? "装甲" : "武器";
    }

    public static class LoadoutBattleContext {
        private final LoadoutRepository.StoredBlueprint blueprint;
        private final LoadoutGrowthSnapshot growth;
        private final LoadoutEffectiveStats stats;

        public LoadoutBattleContext(
                LoadoutRepository.StoredBlueprint blueprint,
                LoadoutGrowthSnapshot growth,
                LoadoutEffectiveStats stats
        ) {
            this.blueprint = blueprint;
            this.growth = growth;
            this.stats = stats;
        }

        public LoadoutRepository.StoredBlueprint getBlueprint() {
            return blueprint;
        }

        public LoadoutGrowthSnapshot getGrowth() {
            return growth;
        }

        public LoadoutEffectiveStats getStats() {
            return stats;
        }
    }
}
