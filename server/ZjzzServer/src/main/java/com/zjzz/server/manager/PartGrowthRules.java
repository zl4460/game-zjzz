package com.zjzz.server.manager;

import com.zjzz.server.model.ChipDefinition;
import com.zjzz.server.model.PartDefinition;
import com.zjzz.server.model.PartUpgradeCost;

import java.util.Collections;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 部件强化和战术芯片的静态规则。
 * 客户端也保存同一份轻量规则，用于按钮费用和状态预览；服务端始终是权威计算结果。
 */
public final class PartGrowthRules {

    public static final int MAX_SLOT_LEVEL = 9999;
    public static final String CALIBRATION_CHIP_ID = "calibration_chip";
    public static final String TYPE_ATTACK = "ATTACK";
    public static final String TYPE_DEFENSE = "DEFENSE";
    public static final String TYPE_UTILITY = "UTILITY";
    public static final String SLOT_CORE = "core";
    public static final String SLOT_UPPER = "upper";
    public static final String SLOT_LOWER = "lower";
    public static final String SLOT_PRIMARY_WEAPON = "primaryWeapon";
    public static final String SLOT_SECONDARY_WEAPON = "secondaryWeapon";
    public static final String SLOT_AUX = "aux";
    public static final List<String> SLOT_KEYS = Collections.unmodifiableList(
            Arrays.asList(
                    SLOT_CORE,
                    SLOT_UPPER,
                    SLOT_LOWER,
                    SLOT_PRIMARY_WEAPON,
                    SLOT_SECONDARY_WEAPON,
                    SLOT_AUX
            )
    );

    private static final Map<Integer, PartUpgradeCost> UPGRADE_COSTS;
    private static final Map<String, ChipDefinition> CHIP_DEFINITIONS;

    static {
        Map<Integer, PartUpgradeCost> costs = new LinkedHashMap<>();
        costs.put(2, new PartUpgradeCost(2, 40, 0, 1));
        costs.put(3, new PartUpgradeCost(3, 90, 0, 2));
        costs.put(4, new PartUpgradeCost(4, 160, 1, 4));
        costs.put(5, new PartUpgradeCost(5, 260, 3, 7));
        UPGRADE_COSTS = Collections.unmodifiableMap(costs);

        Map<String, ChipDefinition> chips = new LinkedHashMap<>();
        addChipFamily(chips, "firepower", "火力芯片", TYPE_ATTACK, "firepower", 10);
        addChipFamily(chips, "armor", "装甲芯片", TYPE_DEFENSE, "armor", 2);
        addChipFamily(chips, "hp", "耐久芯片", TYPE_DEFENSE, "hp", 30);
        addChipFamily(chips, "energy", "能源芯片", TYPE_UTILITY, "energyCapacity", 8);
        addChipFamily(chips, "regen", "回能芯片", TYPE_UTILITY, "energyRegen", 2);
        addChipFamily(chips, "speed", "机动芯片", TYPE_UTILITY, "speed", 0.3);
        CHIP_DEFINITIONS = Collections.unmodifiableMap(chips);
    }

    private PartGrowthRules() {
    }

    public static PartUpgradeCost upgradeCost(int targetLevel) {
        if (targetLevel < 2 || targetLevel > MAX_SLOT_LEVEL) {
            return null;
        }
        PartUpgradeCost fixed = UPGRADE_COSTS.get(targetLevel);
        if (fixed != null) {
            return fixed;
        }
        int overflowSteps = targetLevel - 5;
        long metal = 260L
                + 80L * overflowSteps
                + 10L * overflowSteps * overflowSteps;
        int crystal = 3 + overflowSteps / 5;
        int calibrationChips = 7 + (overflowSteps + 1) / 2;
        return new PartUpgradeCost(
                targetLevel,
                (int) metal,
                crystal,
                calibrationChips
        );
    }

    public static ChipDefinition chip(String chipId) {
        return chipId == null ? null : CHIP_DEFINITIONS.get(chipId);
    }

    public static Map<String, ChipDefinition> chips() {
        return CHIP_DEFINITIONS;
    }

    public static int socketUnlockLevel(int socketIndex) {
        if (socketIndex == 0) {
            return 3;
        }
        if (socketIndex == 1) {
            return 5;
        }
        return -1;
    }

    public static String slotFor(PartDefinition part) {
        if (part == null) {
            return "";
        }
        switch (part.getCategory()) {
            case "CORE":
                return SLOT_CORE;
            case "UPPER":
                return SLOT_UPPER;
            case "LOWER":
                return SLOT_LOWER;
            case "WEAPON":
                return "PRIMARY".equals(part.getWeaponType())
                        ? SLOT_PRIMARY_WEAPON
                        : SLOT_SECONDARY_WEAPON;
            case "AUX":
                return SLOT_AUX;
            default:
                return "";
        }
    }

    public static boolean isSlotKey(String slotKey) {
        return slotKey != null && SLOT_KEYS.contains(slotKey);
    }

    public static boolean acceptsChip(
            PartDefinition part,
            ChipDefinition chip
    ) {
        if (part == null || chip == null) {
            return false;
        }
        String category = part.getCategory();
        if (!acceptsChipType(category, chip.getType())) {
            return false;
        }
        if (chip.getId().startsWith("chip-speed-")) {
            return "LOWER".equals(category) || "WEAPON".equals(category);
        }
        return true;
    }

    public static int effectiveHp(PartDefinition part, int level) {
        if ("UPPER".equals(part.getCategory())) {
            return rounded(
                    part.getHp() * multiplier(level, 0.06, 0.02)
            );
        }
        if ("LOWER".equals(part.getCategory())) {
            return rounded(
                    part.getHp() * multiplier(level, 0.05, 0.02)
            );
        }
        if ("AUX".equals(part.getCategory())) {
            return rounded(
                    part.getHp() * multiplier(level, 0.04, 0.015)
            );
        }
        return part.getHp();
    }

    public static int effectiveArmor(PartDefinition part, int level) {
        if ("UPPER".equals(part.getCategory())) {
            return rounded(
                    part.getArmor() * multiplier(level, 0.03, 0.01)
            );
        }
        return part.getArmor();
    }

    public static int effectiveFirepower(PartDefinition part, int level) {
        if ("WEAPON".equals(part.getCategory())) {
            return rounded(
                    part.getFirepower() * multiplier(level, 0.07, 0.02)
            );
        }
        return part.getFirepower();
    }

    public static int effectiveEnergyCapacity(PartDefinition part, int level) {
        if ("CORE".equals(part.getCategory())) {
            return rounded(
                    part.getEnergyCapacity()
                            * multiplier(level, 0.05, 0.015)
            );
        }
        return part.getEnergyCapacity();
    }

    public static int effectiveEnergyRegen(PartDefinition part, int level) {
        if ("CORE".equals(part.getCategory())) {
            return rounded(
                    part.getEnergyRegen() * multiplier(level, 0.04, 0.01)
            );
        }
        return part.getEnergyRegen();
    }

    public static int effectiveCarryCapacity(PartDefinition part, int level) {
        if ("LOWER".equals(part.getCategory())) {
            return rounded(
                    part.getCarryCapacity()
                            * multiplier(level, 0.04, 0.015)
            );
        }
        return part.getCarryCapacity();
    }

    private static boolean acceptsChipType(String category, String chipType) {
        if ("CORE".equals(category) || "LOWER".equals(category)) {
            return TYPE_UTILITY.equals(chipType);
        }
        if ("UPPER".equals(category)) {
            return TYPE_DEFENSE.equals(chipType);
        }
        if ("WEAPON".equals(category)) {
            return TYPE_ATTACK.equals(chipType) || TYPE_UTILITY.equals(chipType);
        }
        if ("AUX".equals(category)) {
            return TYPE_DEFENSE.equals(chipType) || TYPE_UTILITY.equals(chipType);
        }
        return false;
    }

    private static double multiplier(
            int level,
            double earlyRate,
            double overflowRate
    ) {
        int safeLevel = Math.max(1, Math.min(MAX_SLOT_LEVEL, level));
        int earlyGrowth = Math.min(safeLevel - 1, 4);
        int overflowGrowth = Math.max(0, safeLevel - 5);
        return 1.0
                + earlyRate * earlyGrowth
                + overflowRate * overflowGrowth;
    }

    private static int rounded(double value) {
        return (int) Math.round(value);
    }

    private static void addChipFamily(
            Map<String, ChipDefinition> target,
            String family,
            String displayName,
            String type,
            String stat,
            double baseValue
    ) {
        addChip(target, family, displayName, type, stat, baseValue, "common", "普通", 1.0);
        addChip(target, family, displayName, type, stat, baseValue, "fine", "精良", 1.5);
        addChip(target, family, displayName, type, stat, baseValue, "rare", "稀有", 2.0);
    }

    private static void addChip(
            Map<String, ChipDefinition> target,
            String family,
            String displayName,
            String type,
            String stat,
            double baseValue,
            String quality,
            String qualityName,
            double multiplier
    ) {
        String id = "chip-" + family + "-" + quality;
        double rawValue = baseValue * multiplier;
        double value = "speed".equals(stat)
                ? Math.round(rawValue * 100.0) / 100.0
                : Math.round(rawValue);
        ChipDefinition definition = new ChipDefinition(
                id,
                displayName + "·" + qualityName,
                type,
                stat,
                baseValue,
                quality.toUpperCase(Locale.ROOT),
                value
        );
        target.put(id, definition);
    }
}
