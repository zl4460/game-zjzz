package com.zjzz.server.manager;

import com.zjzz.server.model.ChipDefinition;
import com.zjzz.server.model.PartDefinition;
import com.zjzz.server.model.PartUpgradeCost;

import java.util.Collections;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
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
    public static final String QUALITY_STANDARD = "STANDARD";
    public static final String QUALITY_IMPROVED = "IMPROVED";
    public static final String QUALITY_REFINED = "REFINED";
    public static final String QUALITY_ADVANCED = "ADVANCED";
    public static final String QUALITY_PROTOTYPE = "PROTOTYPE";
    public static final String TIER_I = "I";
    public static final String TIER_II = "II";
    public static final String TIER_III = "III";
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
    private static final Map<String, Double> PART_QUALITY_MULTIPLIERS;
    private static final Map<String, Double> PART_TIER_MULTIPLIERS;
    private static final Map<String, Double> CHIP_QUALITY_MULTIPLIERS;
    private static final Map<String, ChipDefinition> CHIP_DEFINITIONS;

    static {
        Map<Integer, PartUpgradeCost> costs = new LinkedHashMap<>();
        costs.put(2, new PartUpgradeCost(2, 40, 0, 1));
        costs.put(3, new PartUpgradeCost(3, 90, 0, 2));
        costs.put(4, new PartUpgradeCost(4, 160, 1, 4));
        costs.put(5, new PartUpgradeCost(5, 260, 3, 7));
        UPGRADE_COSTS = Collections.unmodifiableMap(costs);

        Map<String, Double> qualities = new LinkedHashMap<>();
        qualities.put(QUALITY_STANDARD, 1.00);
        qualities.put(QUALITY_IMPROVED, 1.06);
        qualities.put(QUALITY_REFINED, 1.12);
        qualities.put(QUALITY_ADVANCED, 1.20);
        qualities.put(QUALITY_PROTOTYPE, 1.30);
        PART_QUALITY_MULTIPLIERS = Collections.unmodifiableMap(qualities);

        Map<String, Double> tiers = new LinkedHashMap<>();
        tiers.put(TIER_I, 1.00);
        tiers.put(TIER_II, 1.08);
        tiers.put(TIER_III, 1.16);
        PART_TIER_MULTIPLIERS = Collections.unmodifiableMap(tiers);

        Map<String, Double> chipQualities = new LinkedHashMap<>();
        chipQualities.put(QUALITY_STANDARD, 1.00);
        chipQualities.put(QUALITY_IMPROVED, 1.25);
        chipQualities.put(QUALITY_REFINED, 1.50);
        chipQualities.put(QUALITY_ADVANCED, 1.85);
        chipQualities.put(QUALITY_PROTOTYPE, 2.20);
        CHIP_QUALITY_MULTIPLIERS = Collections.unmodifiableMap(chipQualities);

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

    public static boolean isPartQuality(String quality) {
        return quality != null && PART_QUALITY_MULTIPLIERS.containsKey(quality);
    }

    public static boolean isPartTier(String tier) {
        return tier != null && PART_TIER_MULTIPLIERS.containsKey(tier);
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
            return effectiveValue(part, part.getHp(), level, 0.06, 0.02);
        }
        if ("LOWER".equals(part.getCategory())) {
            return effectiveValue(part, part.getHp(), level, 0.05, 0.02);
        }
        if ("AUX".equals(part.getCategory())) {
            return effectiveValue(part, part.getHp(), level, 0.04, 0.015);
        }
        return effectiveValue(part, part.getHp(), level, 0, 0);
    }

    public static int effectiveArmor(PartDefinition part, int level) {
        if ("UPPER".equals(part.getCategory())) {
            return effectiveValue(part, part.getArmor(), level, 0.03, 0.01);
        }
        return effectiveValue(part, part.getArmor(), level, 0, 0);
    }

    public static int effectiveFirepower(PartDefinition part, int level) {
        if ("WEAPON".equals(part.getCategory())) {
            return effectiveValue(part, part.getFirepower(), level, 0.07, 0.02);
        }
        return effectiveValue(part, part.getFirepower(), level, 0, 0);
    }

    public static int effectiveEnergyCapacity(PartDefinition part, int level) {
        if ("CORE".equals(part.getCategory())) {
            return effectiveValue(
                    part,
                    part.getEnergyCapacity(),
                    level,
                    0.05,
                    0.015
            );
        }
        return effectiveValue(part, part.getEnergyCapacity(), level, 0, 0);
    }

    public static int effectiveEnergyRegen(PartDefinition part, int level) {
        if ("CORE".equals(part.getCategory())) {
            return effectiveValue(
                    part,
                    part.getEnergyRegen(),
                    level,
                    0.04,
                    0.01
            );
        }
        return effectiveValue(part, part.getEnergyRegen(), level, 0, 0);
    }

    public static int effectiveCarryCapacity(PartDefinition part, int level) {
        if ("LOWER".equals(part.getCategory())) {
            return effectiveValue(
                    part,
                    part.getCarryCapacity(),
                    level,
                    0.04,
                    0.015
            );
        }
        return effectiveValue(part, part.getCarryCapacity(), level, 0, 0);
    }

    public static double effectiveSpeed(PartDefinition part, int level) {
        return Math.round(
                part.getSpeed()
                        * intrinsicMultiplier(part)
                        * multiplier(level, 0, 0)
                        * 100.0
        ) / 100.0;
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

    private static int effectiveValue(
            PartDefinition part,
            int baseValue,
            int level,
            double earlyRate,
            double overflowRate
    ) {
        return rounded(
                baseValue
                        * intrinsicMultiplier(part)
                        * multiplier(level, earlyRate, overflowRate)
        );
    }

    private static double intrinsicMultiplier(PartDefinition part) {
        Double quality = PART_QUALITY_MULTIPLIERS.get(part.getQuality());
        Double tier = PART_TIER_MULTIPLIERS.get(part.getTier());
        if (quality == null || tier == null) {
            throw new IllegalArgumentException(
                    "部件品质或等阶无效：" + part.getId()
            );
        }
        return quality * tier;
    }

    private static void addChipFamily(
            Map<String, ChipDefinition> target,
            String family,
            String displayName,
            String type,
            String stat,
            double baseValue
    ) {
        addChip(target, family, displayName, type, stat, baseValue, "common", "制式");
        addChip(target, family, displayName, type, stat, baseValue, "fine", "改良");
        addChip(target, family, displayName, type, stat, baseValue, "rare", "精工");
        addChip(target, family, displayName, type, stat, baseValue, "advanced", "尖端");
        addChip(target, family, displayName, type, stat, baseValue, "prototype", "原型");
    }

    private static void addChip(
            Map<String, ChipDefinition> target,
            String family,
            String displayName,
            String type,
            String stat,
            double baseValue,
            String qualitySuffix,
            String qualityName
    ) {
        String id = "chip-" + family + "-" + qualitySuffix;
        String quality;
        if ("common".equals(qualitySuffix)) {
            quality = QUALITY_STANDARD;
        } else if ("fine".equals(qualitySuffix)) {
            quality = QUALITY_IMPROVED;
        } else if ("rare".equals(qualitySuffix)) {
            quality = QUALITY_REFINED;
        } else if ("advanced".equals(qualitySuffix)) {
            quality = QUALITY_ADVANCED;
        } else if ("prototype".equals(qualitySuffix)) {
            quality = QUALITY_PROTOTYPE;
        } else {
            throw new IllegalArgumentException(
                    "未知芯片品质：" + qualitySuffix
            );
        }
        double rawValue = baseValue * CHIP_QUALITY_MULTIPLIERS.get(quality);
        double value = "speed".equals(stat)
                ? Math.round(rawValue * 100.0) / 100.0
                : Math.round(rawValue);
        ChipDefinition definition = new ChipDefinition(
                id,
                displayName + "·" + qualityName,
                type,
                stat,
                baseValue,
                quality,
                value,
                "chip-" + family
        );
        target.put(id, definition);
    }
}
