package com.zjzz.server;

import com.zjzz.server.manager.PartGrowthRules;
import com.zjzz.server.manager.SlotMilestoneRules;
import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.PartGrowthSnapshot;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SlotMilestoneRulesTest {

    @Test
    void resolvesSharedSlotTiersAtThreeAndFive() {
        BlueprintSelection selection = installedSelection();
        PartGrowthSnapshot growth = new PartGrowthSnapshot();
        growth.getSlotLevels().put("core", 3);
        growth.getSlotLevels().put("upper", 5);
        growth.getSlotLevels().put("lower", 2);
        growth.getSlotLevels().put("primaryWeapon", 5);
        growth.getSlotLevels().put("secondaryWeapon", 3);
        growth.getSlotLevels().put("aux", 4);

        Map<String, Integer> tiers = SlotMilestoneRules.tiers(
                selection,
                growth
        );

        assertEquals(3, tiers.get(PartGrowthRules.SLOT_CORE));
        assertEquals(5, tiers.get(PartGrowthRules.SLOT_UPPER));
        assertEquals(0, tiers.get(PartGrowthRules.SLOT_LOWER));
        assertEquals(5, tiers.get(PartGrowthRules.SLOT_PRIMARY_WEAPON));
        assertEquals(3, tiers.get(PartGrowthRules.SLOT_SECONDARY_WEAPON));
        assertEquals(3, tiers.get(PartGrowthRules.SLOT_AUX));
    }

    @Test
    void doesNotActivateEmptySecondaryOrAuxSlots() {
        BlueprintSelection selection = installedSelection();
        selection.setSecondaryWeapon(null);
        selection.setAux(null);
        PartGrowthSnapshot growth = new PartGrowthSnapshot();
        growth.getSlotLevels().put("secondaryWeapon", 5);
        growth.getSlotLevels().put("aux", 5);

        Map<String, Integer> tiers = SlotMilestoneRules.tiers(
                selection,
                growth
        );

        assertEquals(0, tiers.get(PartGrowthRules.SLOT_SECONDARY_WEAPON));
        assertEquals(0, tiers.get(PartGrowthRules.SLOT_AUX));
    }

    @Test
    void exposesTheSameCombatMultipliersAsClientRuntime() {
        BlueprintSelection selection = installedSelection();
        PartGrowthSnapshot growth = new PartGrowthSnapshot();
        for (String slot : PartGrowthRules.SLOT_KEYS) {
            growth.getSlotLevels().put(slot, 5);
        }

        Map<String, Object> resolved = SlotMilestoneRules.resolve(
                selection,
                growth
        );

        assertEquals(
                0.92,
                effect(resolved, "core", "weaponCooldownScale")
        );
        assertEquals(
                0.45,
                effect(resolved, "core", "killCooldownRefundSeconds")
        );
        assertEquals(
                0.20,
                effect(resolved, "upper", "emergencyShieldRatio")
        );
        assertEquals(
                1.25,
                effect(resolved, "lower", "chargedShotScale")
        );
        assertEquals(
                1.60,
                effect(resolved, "primaryWeapon", "nthShotScale")
        );
        assertEquals(
                1,
                effect(resolved, "secondaryWeapon", "extraProjectileCount")
        );
        assertEquals(
                0.06,
                effect(resolved, "aux", "shieldRatio")
        );
    }

    private double effect(
            Map<String, Object> resolved,
            String slot,
            String field
    ) {
        @SuppressWarnings("unchecked")
        Map<String, Object> effects = (Map<String, Object>) resolved.get(slot);
        return ((Number) effects.get(field)).doubleValue();
    }

    private BlueprintSelection installedSelection() {
        BlueprintSelection selection = new BlueprintSelection();
        selection.setCore("core-r2");
        selection.setUpper("upper-heavy");
        selection.setLower("lower-track");
        selection.setPrimaryWeapon("weapon-cannon");
        selection.setSecondaryWeapon("weapon-missile");
        selection.setAux("aux-repair");
        return selection;
    }
}
