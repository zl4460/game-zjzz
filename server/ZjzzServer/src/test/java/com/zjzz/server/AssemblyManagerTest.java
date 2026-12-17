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

    private CatalogManager catalog;
    private AssemblyManager assembly;

    @BeforeEach
    void setUp() {
        catalog = new CatalogManager(new ObjectMapper());
        assembly = new AssemblyManager(catalog);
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

    @Test
    void rejectsExplicitMountMismatchesWithSuggestions() {
        AssemblyValidationResult heavyOnWheel = assembly.validate(selection(
                "core-r1",
                "upper-heavy",
                "lower-wheel",
                "weapon-mg",
                null,
                null
        ));
        assertFalse(heavyOnWheel.isValid());
        assertTrue(heavyOnWheel.getErrors().stream().anyMatch(
                error -> error.contains("heavy-chassis-socket")
                        && error.contains("lower-track")
                        && error.contains("lower-quad")
        ));

        AssemblyValidationResult commandTurretOnTrack = assembly.validate(selection(
                "core-r2",
                "upper-command",
                "lower-track",
                "weapon-mg",
                null,
                null
        ));
        assertFalse(commandTurretOnTrack.isValid());
        assertTrue(commandTurretOnTrack.getErrors().stream().anyMatch(
                error -> error.contains("waist-ring")
                        && error.contains("lower-quad")
        ));

        AssemblyValidationResult heavyWeaponOnHumanoid = assembly.validate(
                selection(
                        "core-r2",
                        "upper-command",
                        "lower-quad",
                        "weapon-energy",
                        null,
                        null
                )
        );
        assertFalse(heavyWeaponOnHumanoid.isValid());
        assertTrue(heavyWeaponOnHumanoid.getErrors().stream().anyMatch(
                error -> error.contains("heavy-primary-socket")
                        && error.contains("普通炮塔式上身")
        ));

        AssemblyValidationResult radarOnHumanoid = assembly.validate(selection(
                "core-r2",
                "upper-command",
                "lower-quad",
                "weapon-mg",
                null,
                "aux-radar"
        ));
        assertFalse(radarOnHumanoid.isValid());
        assertTrue(radarOnHumanoid.getErrors().stream().anyMatch(
                error -> error.contains("top-aux")
                        && error.contains("upper-command")
        ));
    }

    @Test
    void acceptsMatchingCommandTurretAndHeavyWeaponBuilds() {
        AssemblyValidationResult commandTurret = assembly.validate(selection(
                "core-r2",
                "upper-command",
                "lower-quad",
                "weapon-mg",
                null,
                "aux-shield"
        ));
        AssemblyValidationResult heavyWeapon = assembly.validate(selection(
                "core-r2",
                "upper-reactive",
                "lower-track",
                "weapon-energy",
                null,
                null
        ));

        assertTrue(
                commandTurret.isValid(),
                String.join("；", commandTurret.getErrors())
        );
        assertTrue(
                heavyWeapon.isValid(),
                String.join("；", heavyWeapon.getErrors())
        );
        assertEquals("HUMANOID_CHASSIS", catalog.findAssembly("lower-quad")
                .getMountClass());
        assertTrue(catalog.findAssembly("lower-quad")
                .getProvides()
                .contains("waist-ring"));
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
