package com.zjzz.server.manager;

import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.PartGrowthSnapshot;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 六个共享强化槽位的 Lv.3/Lv.5 战斗里程碑。
 * 效果只取决于槽位等级；副武器和辅助槽未安装部件时不激活。
 */
public final class SlotMilestoneRules {

    public static final int LEVEL_THREE = 3;
    public static final int LEVEL_FIVE = 5;

    private SlotMilestoneRules() {
    }

    public static int tierForLevel(int level) {
        if (level >= LEVEL_FIVE) {
            return 5;
        }
        if (level >= LEVEL_THREE) {
            return 3;
        }
        return 0;
    }

    public static Map<String, Integer> tiers(
            BlueprintSelection selection,
            PartGrowthSnapshot growth
    ) {
        Map<String, Integer> tiers = new LinkedHashMap<>();
        for (String slotKey : PartGrowthRules.SLOT_KEYS) {
            boolean installed = slotInstalled(selection, slotKey);
            tiers.put(
                    slotKey,
                    installed
                            ? tierForLevel(growth.levelOf(slotKey))
                            : 0
            );
        }
        return tiers;
    }

    public static Map<String, Object> resolve(
            BlueprintSelection selection,
            PartGrowthSnapshot growth
    ) {
        Map<String, Integer> tiers = tiers(selection, growth);
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("tiers", tiers);

        int core = tiers.get(PartGrowthRules.SLOT_CORE);
        Map<String, Object> coreEffects = new LinkedHashMap<>();
        coreEffects.put("weaponCooldownScale", core >= 3 ? 0.92 : 1.0);
        coreEffects.put("killCooldownRefundSeconds", core >= 5 ? 0.45 : 0.0);
        snapshot.put("core", coreEffects);

        int upper = tiers.get(PartGrowthRules.SLOT_UPPER);
        Map<String, Object> upperEffects = new LinkedHashMap<>();
        upperEffects.put("incomingDamageScale", upper >= 3 ? 0.92 : 1.0);
        upperEffects.put("emergencyShieldRatio", upper >= 5 ? 0.20 : 0.0);
        upperEffects.put("emergencyShieldSeconds", upper >= 5 ? 8 : 0);
        snapshot.put("upper", upperEffects);

        int lower = tiers.get(PartGrowthRules.SLOT_LOWER);
        Map<String, Object> lowerEffects = new LinkedHashMap<>();
        lowerEffects.put("moveSpeedScale", lower >= 3 ? 1.10 : 1.0);
        lowerEffects.put("chargeSeconds", lower >= 5 ? 2 : 0);
        lowerEffects.put("chargedShotScale", lower >= 5 ? 1.25 : 1.0);
        snapshot.put("lower", lowerEffects);

        int primary = tiers.get(PartGrowthRules.SLOT_PRIMARY_WEAPON);
        Map<String, Object> primaryEffects = new LinkedHashMap<>();
        primaryEffects.put("damageScale", primary >= 3 ? 1.12 : 1.0);
        primaryEffects.put("everyNthShot", primary >= 5 ? 4 : 0);
        primaryEffects.put("nthShotScale", primary >= 5 ? 1.60 : 1.0);
        snapshot.put("primaryWeapon", primaryEffects);

        int secondary = tiers.get(PartGrowthRules.SLOT_SECONDARY_WEAPON);
        Map<String, Object> secondaryEffects = new LinkedHashMap<>();
        secondaryEffects.put(
                "cooldownScale",
                secondary >= 3 ? 0.85 : 1.0
        );
        secondaryEffects.put(
                "extraProjectileCount",
                secondary >= 5 ? 1 : 0
        );
        secondaryEffects.put(
                "extraProjectileDamageScale",
                secondary >= 5 ? 0.55 : 1.0
        );
        snapshot.put("secondaryWeapon", secondaryEffects);

        int aux = tiers.get(PartGrowthRules.SLOT_AUX);
        Map<String, Object> auxEffects = new LinkedHashMap<>();
        auxEffects.put(
                "repairIntervalSeconds",
                aux >= 5 ? 6 : aux >= 3 ? 8 : 0
        );
        auxEffects.put(
                "repairRatio",
                aux >= 5 ? 0.03 : aux >= 3 ? 0.02 : 0.0
        );
        auxEffects.put(
                "lowHpShieldThreshold",
                aux >= 5 ? 0.50 : 1.0
        );
        auxEffects.put(
                "shieldRatio",
                aux >= 5 ? 0.06 : 0.0
        );
        auxEffects.put(
                "shieldSeconds",
                aux >= 5 ? 4 : 0
        );
        snapshot.put("aux", auxEffects);
        return snapshot;
    }

    private static boolean slotInstalled(
            BlueprintSelection selection,
            String slotKey
    ) {
        switch (slotKey) {
            case PartGrowthRules.SLOT_CORE:
                return hasText(selection.getCore());
            case PartGrowthRules.SLOT_UPPER:
                return hasText(selection.getUpper());
            case PartGrowthRules.SLOT_LOWER:
                return hasText(selection.getLower());
            case PartGrowthRules.SLOT_PRIMARY_WEAPON:
                return hasText(selection.getPrimaryWeapon());
            case PartGrowthRules.SLOT_SECONDARY_WEAPON:
                return hasText(selection.getSecondaryWeapon());
            case PartGrowthRules.SLOT_AUX:
                return hasText(selection.getAux());
            default:
                return false;
        }
    }

    private static boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
