package com.zjzz.server.manager;

import com.zjzz.server.model.ArmorDefinition;
import com.zjzz.server.model.ArmorWeaponDefinition;
import com.zjzz.server.model.LoadoutChipDefinition;
import com.zjzz.server.model.LoadoutCompatibilityIssue;
import com.zjzz.server.model.LoadoutEffectiveStats;
import com.zjzz.server.model.LoadoutGrowthSnapshot;
import com.zjzz.server.model.LoadoutSelection;
import com.zjzz.server.model.LoadoutShotDamage;
import com.zjzz.server.model.LoadoutUpgradeCost;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 两槽位装甲战斗的权威纯规则。
 * 客户端保存相同公式用于预览，战斗结算以服务端结果为准。
 */
public final class LoadoutRules {

    public static final int MAX_LEVEL = 9999;
    public static final String SLOT_ARMOR = "armor";
    public static final String SLOT_WEAPON = "weapon";
    public static final String QUALITY_STANDARD = "STANDARD";
    public static final String QUALITY_IMPROVED = "IMPROVED";
    public static final String QUALITY_REFINED = "REFINED";
    public static final String QUALITY_ADVANCED = "ADVANCED";
    public static final String QUALITY_PROTOTYPE = "PROTOTYPE";
    public static final String TIER_I = "I";
    public static final String TIER_II = "II";
    public static final String TIER_III = "III";

    private static final Map<String, Double> QUALITY_MULTIPLIERS;
    private static final Map<String, Double> TIER_MULTIPLIERS;
    private static final Map<String, Integer> MOUNT_RANKS;
    private static final Map<Integer, LoadoutUpgradeCost> FIXED_COSTS;
    private static final Map<String, LoadoutChipDefinition> CHIPS;

    static {
        Map<String, Double> qualities = new LinkedHashMap<>();
        qualities.put(QUALITY_STANDARD, 1.00);
        qualities.put(QUALITY_IMPROVED, 1.06);
        qualities.put(QUALITY_REFINED, 1.12);
        qualities.put(QUALITY_ADVANCED, 1.20);
        qualities.put(QUALITY_PROTOTYPE, 1.30);
        QUALITY_MULTIPLIERS = Collections.unmodifiableMap(qualities);

        Map<String, Double> tiers = new LinkedHashMap<>();
        tiers.put(TIER_I, 1.00);
        tiers.put(TIER_II, 1.08);
        tiers.put(TIER_III, 1.16);
        TIER_MULTIPLIERS = Collections.unmodifiableMap(tiers);

        Map<String, Integer> mounts = new LinkedHashMap<>();
        mounts.put("LIGHT", 1);
        mounts.put("STANDARD", 2);
        mounts.put("HEAVY", 3);
        MOUNT_RANKS = Collections.unmodifiableMap(mounts);

        Map<Integer, LoadoutUpgradeCost> costs = new LinkedHashMap<>();
        costs.put(2, new LoadoutUpgradeCost(2, 60, 0, 1));
        costs.put(3, new LoadoutUpgradeCost(3, 120, 0, 2));
        costs.put(4, new LoadoutUpgradeCost(4, 220, 1, 4));
        costs.put(5, new LoadoutUpgradeCost(5, 360, 3, 7));
        FIXED_COSTS = Collections.unmodifiableMap(costs);

        CHIPS = buildChipDefinitions();
    }

    private LoadoutRules() {
    }

    public static boolean isQuality(String quality) {
        return quality != null && QUALITY_MULTIPLIERS.containsKey(quality);
    }

    public static boolean isTier(String tier) {
        return tier != null && TIER_MULTIPLIERS.containsKey(tier);
    }

    public static double qualityMultiplier(String quality) {
        Double multiplier = QUALITY_MULTIPLIERS.get(quality);
        if (multiplier == null) {
            throw new IllegalArgumentException("未知品质：" + quality);
        }
        return multiplier;
    }

    public static double tierMultiplier(String tier) {
        Double multiplier = TIER_MULTIPLIERS.get(tier);
        if (multiplier == null) {
            throw new IllegalArgumentException("未知等阶：" + tier);
        }
        return multiplier;
    }

    public static LoadoutUpgradeCost upgradeCost(int targetLevel) {
        if (targetLevel < 2 || targetLevel > MAX_LEVEL) {
            return null;
        }
        LoadoutUpgradeCost fixed = FIXED_COSTS.get(targetLevel);
        if (fixed != null) {
            return fixed;
        }
        int overflowSteps = targetLevel - 5;
        int metal = 360
                + 100 * overflowSteps
                + 12 * overflowSteps * overflowSteps;
        int crystal = 3 + overflowSteps / 5;
        int calibrationChips = 7 + (overflowSteps + 1) / 2;
        return new LoadoutUpgradeCost(
                targetLevel,
                metal,
                crystal,
                calibrationChips
        );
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

    public static List<LoadoutChipDefinition> chips() {
        return List.copyOf(CHIPS.values());
    }

    public static LoadoutChipDefinition chip(String chipId) {
        return chipId == null ? null : CHIPS.get(chipId);
    }

    public static List<LoadoutChipDefinition> chipsForSlot(String slot) {
        List<LoadoutChipDefinition> result = new ArrayList<>();
        for (LoadoutChipDefinition chip : CHIPS.values()) {
            if (chip.getSlot().equals(slot)) {
                result.add(chip);
            }
        }
        return result;
    }

    public static boolean acceptsChip(String slot, String chipId) {
        LoadoutChipDefinition chip = chip(chipId);
        return chip != null && chip.getSlot().equals(slot);
    }

    public static LoadoutEffectiveStats.ArmorStats resolveArmorStats(
            ArmorDefinition armor,
            int level,
            List<String> chipIds
    ) {
        List<LoadoutChipDefinition> chips = resolveChips(
                SLOT_ARMOR,
                chipIds
        );
        int safeLevel = normalizeLevel(level);
        double intrinsic = qualityMultiplier(armor.getQuality())
                * tierMultiplier(armor.getTier());
        double hpPercent = upgradeBonus(safeLevel, 0.08, 0.022)
                + chipTotal(chips, "hpPercent");
        double armorFlat = chipTotal(chips, "armorRatingFlat");
        double energyCapacityPercent = upgradeBonus(safeLevel, 0.03, 0.01)
                + chipTotal(chips, "energyCapacityPercent");
        double energyRegenPercent = upgradeBonus(safeLevel, 0.03, 0.01)
                + chipTotal(chips, "energyRegenPercent");
        return new LoadoutEffectiveStats.ArmorStats(
                round2(armor.getBase().getMaxHp() * intrinsic * (1 + hpPercent)),
                round2(
                        armor.getBase().getArmorRating()
                                * intrinsic
                                * (1 + upgradeBonus(safeLevel, 0.04, 0.012))
                                + armorFlat
                ),
                round2(armor.getBase().getMoveSpeed() * intrinsic),
                round2(
                        armor.getBase().getEnergyCapacity()
                                * intrinsic
                                * (1 + energyCapacityPercent)
                ),
                round2(
                        armor.getBase().getEnergyRegen()
                                * intrinsic
                                * (1 + energyRegenPercent)
                )
        );
    }

    public static LoadoutEffectiveStats.WeaponStats resolveWeaponStats(
            ArmorWeaponDefinition weapon,
            int level,
            List<String> chipIds
    ) {
        List<LoadoutChipDefinition> chips = resolveChips(
                SLOT_WEAPON,
                chipIds
        );
        int safeLevel = normalizeLevel(level);
        double intrinsic = qualityMultiplier(weapon.getQuality())
                * tierMultiplier(weapon.getTier());
        double damagePercent = upgradeBonus(safeLevel, 0.07, 0.02)
                + chipTotal(chips, "damagePercent");
        double penetration = weapon.getBase().getPenetration()
                * intrinsic
                * (1 + upgradeBonus(safeLevel, 0.03, 0.008))
                + chipTotal(chips, "penetrationFlat");
        double fireRatePercent = chipTotal(chips, "fireRatePercent");
        return new LoadoutEffectiveStats.WeaponStats(
                round2(
                        weapon.getBase().getDamage()
                                * intrinsic
                                * (1 + damagePercent)
                ),
                round2(
                        weapon.getBase().getAttackInterval()
                                / (1 + fireRatePercent)
                ),
                weapon.getBase().getAttackRange(),
                round2(penetration),
                weapon.getBase().getEnergyCostPerShot(),
                weapon.getBase().getProjectileSpeed(),
                weapon.getBase().getProjectileRadius()
        );
    }

    public static LoadoutEffectiveStats.MilestoneStats resolveMilestones(
            LoadoutSelection selection,
            LoadoutGrowthSnapshot growth
    ) {
        int armorTier = hasText(selection.getArmorId())
                ? milestoneTier(growth.levelOf(SLOT_ARMOR))
                : 0;
        int weaponTier = hasText(selection.getWeaponId())
                ? milestoneTier(growth.levelOf(SLOT_WEAPON))
                : 0;
        return new LoadoutEffectiveStats.MilestoneStats(
                armorTier,
                weaponTier,
                armorTier >= 3 ? 0.92 : 1.0,
                armorTier >= 5 ? 0.20 : 0.0,
                armorTier >= 5 ? 8 : 0,
                weaponTier >= 3 ? 1.12 : 1.0,
                weaponTier >= 5 ? 4 : 0,
                weaponTier >= 5 ? 1.60 : 1.0
        );
    }

    public static LoadoutEffectiveStats resolveStats(
            ArmorDefinition armor,
            ArmorWeaponDefinition weapon,
            LoadoutGrowthSnapshot growth
    ) {
        LoadoutEffectiveStats.ArmorStats armorStats = resolveArmorStats(
                armor,
                growth.levelOf(SLOT_ARMOR),
                growth.socketsOf(armor.getId())
        );
        LoadoutEffectiveStats.WeaponStats weaponStats = resolveWeaponStats(
                weapon,
                growth.levelOf(SLOT_WEAPON),
                growth.socketsOf(weapon.getId())
        );
        LoadoutSelection selection = new LoadoutSelection(
                armor.getId(),
                weapon.getId()
        );
        return new LoadoutEffectiveStats(
                armorStats,
                weaponStats,
                resolveMilestones(selection, growth)
        );
    }

    public static List<LoadoutCompatibilityIssue> validateLoadout(
            ArmorDefinition armor,
            ArmorWeaponDefinition weapon,
            LoadoutEffectiveStats.ArmorStats armorStats
    ) {
        List<LoadoutCompatibilityIssue> issues = new ArrayList<>();
        if (armor == null) {
            issues.add(new LoadoutCompatibilityIssue(
                    "ARMOR_REQUIRED",
                    "需要一个装甲才能出战",
                    "请先在装甲槽安装一件装甲"
            ));
        } else {
            if ("BIPED".equals(armor.getMovementType())) {
                issues.add(new LoadoutCompatibilityIssue(
                        "UNSUPPORTED_MOVEMENT_TYPE",
                        "人形装甲的八方向行走图尚未启用",
                        "当前版本请选择履带、轮式或飞行装甲"
                ));
            }
            if (!"ROTATING".equals(armor.getWeaponMountMode())) {
                issues.add(new LoadoutCompatibilityIssue(
                        "UNSUPPORTED_WEAPON_MOUNT_MODE",
                        "当前版本只执行独立旋转炮塔",
                        "请选择炮塔模式为独立旋转的装甲"
                ));
            }
        }
        if (weapon == null) {
            issues.add(new LoadoutCompatibilityIssue(
                    "WEAPON_REQUIRED",
                    "需要一门武器才能出战",
                    "请先在武器槽安装一件武器"
            ));
        }
        if (armor != null && weapon != null
                && mountRank(weapon.getRequiredMount())
                > mountRank(armor.getMountCapacity())) {
            issues.add(new LoadoutCompatibilityIssue(
                    "MOUNT_TOO_LOW",
                    weapon.getName()
                            + "需要"
                            + mountLabel(weapon.getRequiredMount())
                            + "炮塔座，当前装甲只能承载"
                            + mountLabel(armor.getMountCapacity())
                            + "武器",
                    "请更换更高承载等级的装甲，或改用更低承载要求的武器"
            ));
        }
        if (armor != null && weapon != null && armorStats != null
                && weapon.getBase().getEnergyCostPerShot()
                > armorStats.getEnergyCapacity()) {
            issues.add(new LoadoutCompatibilityIssue(
                    "ENERGY_CAPACITY_TOO_LOW",
                    "武器单发能耗 "
                            + formatNumber(
                                    weapon.getBase().getEnergyCostPerShot()
                            )
                            + "，超过装甲能量上限 "
                            + formatNumber(armorStats.getEnergyCapacity()),
                    "请更换能量上限更高的装甲，或改用低能耗武器"
            ));
        }
        return Collections.unmodifiableList(issues);
    }

    public static LoadoutShotDamage resolveShotDamage(
            LoadoutEffectiveStats.WeaponStats weapon,
            LoadoutEffectiveStats.ArmorStats targetArmor,
            LoadoutEffectiveStats.MilestoneStats attackerMilestones,
            LoadoutEffectiveStats.MilestoneStats defenderMilestones,
            int firedShotNumber
    ) {
        int shotNumber = Math.max(1, firedShotNumber);
        double outgoingDamage = weapon.getDamage()
                * attackerMilestones.getWeaponDamageScale();
        if (attackerMilestones.getEveryNthShot() > 0
                && shotNumber % attackerMilestones.getEveryNthShot() == 0) {
            outgoingDamage *= attackerMilestones.getNthShotScale();
        }
        double effectiveArmor = Math.max(
                0,
                targetArmor.getArmorRating() - weapon.getPenetration()
        );
        double mitigationRatio = effectiveArmor / (effectiveArmor + 100);
        double afterArmorDamage = outgoingDamage * (1 - mitigationRatio);
        double finalDamage = Math.max(
                1,
                round2(
                        afterArmorDamage
                                * defenderMilestones.getIncomingDamageScale()
                )
        );
        return new LoadoutShotDamage(
                shotNumber,
                round2(outgoingDamage),
                round2(effectiveArmor),
                mitigationRatio,
                round2(afterArmorDamage),
                finalDamage
        );
    }

    private static Map<String, LoadoutChipDefinition> buildChipDefinitions() {
        Map<String, LoadoutChipDefinition> definitions = new LinkedHashMap<>();
        List<ChipFamily> families = List.of(
                new ChipFamily(
                        SLOT_WEAPON,
                        "firepower",
                        "火力芯片",
                        List.of(new EffectValues(
                                "damagePercent",
                                new double[]{0.05, 0.07, 0.10, 0.14, 0.20}
                        ))
                ),
                new ChipFamily(
                        SLOT_WEAPON,
                        "rate",
                        "射速芯片",
                        List.of(new EffectValues(
                                "fireRatePercent",
                                new double[]{0.05, 0.07, 0.10, 0.14, 0.20}
                        ))
                ),
                new ChipFamily(
                        SLOT_WEAPON,
                        "penetration",
                        "穿甲芯片",
                        List.of(new EffectValues(
                                "penetrationFlat",
                                new double[]{5, 7, 10, 14, 20}
                        ))
                ),
                new ChipFamily(
                        SLOT_ARMOR,
                        "hp",
                        "耐久芯片",
                        List.of(new EffectValues(
                                "hpPercent",
                                new double[]{0.05, 0.07, 0.10, 0.14, 0.20}
                        ))
                ),
                new ChipFamily(
                        SLOT_ARMOR,
                        "armor",
                        "装甲芯片",
                        List.of(new EffectValues(
                                "armorRatingFlat",
                                new double[]{6, 9, 13, 17, 25}
                        ))
                ),
                new ChipFamily(
                        SLOT_ARMOR,
                        "energy",
                        "能源芯片",
                        List.of(
                                new EffectValues(
                                        "energyCapacityPercent",
                                        new double[]{
                                                0.06, 0.09, 0.13, 0.17, 0.25
                                        }
                                ),
                                new EffectValues(
                                        "energyRegenPercent",
                                        new double[]{
                                                0.03, 0.04, 0.06, 0.08, 0.12
                                        }
                                )
                        )
                )
        );
        String[] suffixes = {
                "common", "fine", "rare", "advanced", "prototype"
        };
        String[] qualities = {
                QUALITY_STANDARD,
                QUALITY_IMPROVED,
                QUALITY_REFINED,
                QUALITY_ADVANCED,
                QUALITY_PROTOTYPE
        };
        String[] labels = {"制式", "改良", "精工", "尖端", "原型"};
        for (ChipFamily family : families) {
            for (int index = 0; index < qualities.length; index += 1) {
                List<LoadoutChipDefinition.Effect> effects = new ArrayList<>();
                for (EffectValues effectValues : family.effects) {
                    effects.add(new LoadoutChipDefinition.Effect(
                            effectValues.stat,
                            effectValues.values[index]
                    ));
                }
                String id = "chip-"
                        + family.slot
                        + "-"
                        + family.family
                        + "-"
                        + suffixes[index];
                definitions.put(
                        id,
                        new LoadoutChipDefinition(
                                id,
                                family.name + "·" + labels[index],
                                family.slot,
                                family.family,
                                qualities[index],
                                effects
                        )
                );
            }
        }
        return Collections.unmodifiableMap(definitions);
    }

    private static List<LoadoutChipDefinition> resolveChips(
            String slot,
            List<String> chipIds
    ) {
        if (chipIds == null || chipIds.isEmpty()) {
            return new ArrayList<>();
        }
        if (chipIds.size() > 2) {
            throw new IllegalArgumentException("每件装备最多两个芯片槽");
        }
        List<LoadoutChipDefinition> resolved = new ArrayList<>();
        for (String chipId : chipIds) {
            if (!hasText(chipId)) {
                continue;
            }
            LoadoutChipDefinition chip = chip(chipId);
            if (chip == null) {
                throw new IllegalArgumentException("未知芯片：" + chipId);
            }
            if (!slot.equals(chip.getSlot())) {
                throw new IllegalArgumentException(
                        "芯片 " + chipId + " 不能嵌入 " + slot + " 装备"
                );
            }
            resolved.add(chip);
        }
        return resolved;
    }

    private static double chipTotal(
            List<LoadoutChipDefinition> chips,
            String stat
    ) {
        double total = 0;
        for (LoadoutChipDefinition chip : chips) {
            for (LoadoutChipDefinition.Effect effect : chip.getEffects()) {
                if (stat.equals(effect.getStat())) {
                    total += effect.getValue();
                }
            }
        }
        return total;
    }

    private static int normalizeLevel(int level) {
        return Math.max(1, Math.min(MAX_LEVEL, level));
    }

    private static double upgradeBonus(
            int level,
            double earlyRate,
            double overflowRate
    ) {
        int earlySteps = Math.min(level - 1, 4);
        int overflowSteps = Math.max(0, level - 5);
        return earlySteps * earlyRate + overflowSteps * overflowRate;
    }

    private static int milestoneTier(int level) {
        int safeLevel = normalizeLevel(level);
        if (safeLevel >= 5) {
            return 5;
        }
        if (safeLevel >= 3) {
            return 3;
        }
        return 0;
    }

    private static int mountRank(String capacity) {
        Integer rank = MOUNT_RANKS.get(capacity);
        if (rank == null) {
            throw new IllegalArgumentException("未知承载等级：" + capacity);
        }
        return rank;
    }

    private static String mountLabel(String capacity) {
        switch (capacity) {
            case "LIGHT":
                return "轻型";
            case "STANDARD":
                return "标准";
            case "HEAVY":
                return "重型";
            default:
                return capacity;
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private static double round2(double value) {
        return Math.round((value + 1e-10) * 100.0) / 100.0;
    }

    private static String formatNumber(double value) {
        if (Math.rint(value) == value) {
            return Long.toString(Math.round(value));
        }
        return Double.toString(round2(value));
    }

    private static final class ChipFamily {

        private final String slot;
        private final String family;
        private final String name;
        private final List<EffectValues> effects;

        private ChipFamily(
                String slot,
                String family,
                String name,
                List<EffectValues> effects
        ) {
            this.slot = slot;
            this.family = family;
            this.name = name;
            this.effects = effects;
        }
    }

    private static final class EffectValues {

        private final String stat;
        private final double[] values;

        private EffectValues(String stat, double[] values) {
            this.stat = stat;
            this.values = values;
        }
    }
}
