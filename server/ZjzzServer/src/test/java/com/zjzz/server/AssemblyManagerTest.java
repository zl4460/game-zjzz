package com.zjzz.server;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.manager.AssemblyManager;
import com.zjzz.server.manager.CatalogManager;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.BlueprintSelection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AssemblyManagerTest {

    private AssemblyManager assembly;

    @BeforeEach
    void setUp() {
        assembly = new AssemblyManager(new CatalogManager(new ObjectMapper()));
    }

    @Test
    void acceptsLightAndHeavyBuilds() {
        BlueprintSelection light = selection(
                "core-r1",
                "upper-light",
                "lower-track",
                "weapon-mg",
                null,
                "aux-repair"
        );
        BlueprintSelection heavy = selection(
                "core-r2",
                "upper-heavy",
                "lower-track",
                "weapon-cannon",
                "weapon-missile",
                null
        );

        AssemblyValidationResult lightResult = assembly.validate(light);
        AssemblyValidationResult heavyResult = assembly.validate(heavy);

        assertTrue(lightResult.isValid());
        assertEquals(88, lightResult.getStats().getMass());
        assertTrue(heavyResult.isValid());
        assertEquals(99, heavyResult.getStats().getFirepower());
        assertEquals(3.66, heavyResult.getStats().getSpeed());
    }

    @Test
    void rejectsWeaponAboveFrameInterface() {
        BlueprintSelection selection = selection(
                "core-r1",
                "upper-light",
                "lower-hover",
                "weapon-cannon",
                null,
                null
        );

        AssemblyValidationResult result = assembly.validate(selection);

        assertFalse(result.isValid());
        assertTrue(result.getErrors().stream().anyMatch(error -> error.contains("接口等级")));
    }

    private BlueprintSelection selection(
            String core,
            String upper,
            String lower,
            String primaryWeapon,
            String secondaryWeapon,
            String aux
    ) {
        BlueprintSelection selection = new BlueprintSelection();
        selection.setCore(core);
        selection.setUpper(upper);
        selection.setLower(lower);
        selection.setPrimaryWeapon(primaryWeapon);
        selection.setSecondaryWeapon(secondaryWeapon);
        selection.setAux(aux);
        return selection;
    }
}
