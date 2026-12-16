package com.zjzz.server;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.manager.CatalogManager;
import com.zjzz.server.manager.PartGrowthRules;
import com.zjzz.server.model.ChipDefinition;
import com.zjzz.server.model.PartDefinition;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class PartGrowthRulesTest {

    private final CatalogManager catalog = new CatalogManager(new ObjectMapper());

    @Test
    void appliesQualityAndTierToAuthoritativePartStats() {
        PartDefinition upper = catalog.find("upper-heavy");
        PartDefinition lower = catalog.find("lower-track");
        PartDefinition core = catalog.find("core-r2");
        PartDefinition weapon = catalog.find("weapon-cannon");

        assertEquals("REFINED", upper.getQuality());
        assertEquals("II", upper.getTier());
        assertEquals(205, PartGrowthRules.effectiveHp(upper, 2));
        assertEquals(22, PartGrowthRules.effectiveArmor(upper, 2));
        assertEquals(3.66, PartGrowthRules.effectiveSpeed(lower, 2));
        assertEquals(82, PartGrowthRules.effectiveEnergyCapacity(core, 3));
        assertEquals(66, PartGrowthRules.effectiveFirepower(weapon, 3));
    }

    @Test
    void definesFiveChipQualitiesWithSharedMultipliers() {
        assertEquals(30, PartGrowthRules.chips().size());

        ChipDefinition standard = PartGrowthRules.chip("chip-firepower-common");
        ChipDefinition improved = PartGrowthRules.chip("chip-firepower-fine");
        ChipDefinition refined = PartGrowthRules.chip("chip-firepower-rare");
        ChipDefinition advanced = PartGrowthRules.chip("chip-firepower-advanced");
        ChipDefinition prototype = PartGrowthRules.chip("chip-firepower-prototype");

        assertNotNull(standard);
        assertNotNull(improved);
        assertNotNull(refined);
        assertNotNull(advanced);
        assertNotNull(prototype);
        assertEquals("STANDARD", standard.getQuality());
        assertEquals(10, standard.getValue());
        assertEquals("chip-firepower", standard.getIcon());
        assertEquals("IMPROVED", improved.getQuality());
        assertEquals(13, improved.getValue());
        assertEquals("REFINED", refined.getQuality());
        assertEquals(15, refined.getValue());
        assertEquals("ADVANCED", advanced.getQuality());
        assertEquals(19, advanced.getValue());
        assertEquals("PROTOTYPE", prototype.getQuality());
        assertEquals(22, prototype.getValue());
    }
}
