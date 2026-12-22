package com.zjzz.server;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.manager.LoadoutCatalogManager;
import com.zjzz.server.manager.LoadoutRules;
import com.zjzz.server.model.ArmorDefinition;
import com.zjzz.server.model.ArmorWeaponDefinition;
import com.zjzz.server.model.LoadoutChipDefinition;
import com.zjzz.server.model.LoadoutCompatibilityIssue;
import com.zjzz.server.model.LoadoutEffectiveStats;
import com.zjzz.server.model.LoadoutGrowthSnapshot;
import com.zjzz.server.model.LoadoutSelection;
import com.zjzz.server.model.LoadoutShotDamage;
import com.zjzz.server.model.LoadoutUpgradeCost;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoadoutRulesTest {

    private final LoadoutCatalogManager catalog =
            new LoadoutCatalogManager(new ObjectMapper());
    private final ArmorDefinition armor =
            catalog.findArmor("armor-track-test");
    private final ArmorWeaponDefinition weapon =
            catalog.findWeapon("weapon-cannon-test");

    @Test
    void loadsTheVerticalSliceAndKeepsLegacyTermsOut() {
        assertEquals("p0.3", catalog.catalog().getVersion());
        assertEquals(5, catalog.catalog().getArmors().size());
        assertEquals(7, catalog.catalog().getWeapons().size());
        assertNotNull(armor);
        assertNotNull(weapon);
        assertEquals("TRACKED", armor.getMovementType());
        assertEquals("ROTATING", armor.getWeaponMountMode());
        assertEquals("SHELL", weapon.getWeaponKind());
        assertEquals("READY", armor.getVisual().getAssetState());
        assertEquals(
                List.of("S", "SE", "E", "NE", "N", "NW", "W", "SW"),
                armor.getVisual().getDirectionOrder()
        );
        assertEquals(8, armor.getVisual().getDirectionFrames().size());
        assertEquals(512, armor.getVisual().getFrameWidth());
        assertEquals(512, armor.getVisual().getFrameHeight());
        assertEquals(0.5, armor.getVisual().getTurretPivot().getX(), 0.000001);
        assertEquals(0.5, armor.getVisual().getTurretPivot().getY(), 0.000001);
        assertEquals("READY", weapon.getVisual().getAssetState());
        assertEquals("EIGHT_DIR", weapon.getVisual().getRenderMode());
        assertEquals(512, weapon.getVisual().getFrameSize());
        assertEquals(0.5, weapon.getVisual().getPivot().getX(), 0.000001);
        assertEquals(0.5, weapon.getVisual().getPivot().getY(), 0.000001);
        assertEquals(
                -176.02,
                weapon.getVisual().getMuzzleOffset().getY(),
                0.01
        );
        ArmorWeaponDefinition vulcan =
                catalog.findWeapon("weapon-autocannon-vulcan");
        assertNotNull(vulcan);
        assertEquals("EIGHT_DIR", vulcan.getVisual().getRenderMode());
        assertEquals(8, vulcan.getVisual().getDirectionFrames().size());
        assertEquals(8, vulcan.getVisual().getDirectionMuzzleOffsets().size());
        assertEquals(
                -184.2,
                vulcan.getVisual().getDirectionMuzzleOffsets().get("S")
                        .getY(),
                0.01
        );
        ArmorWeaponDefinition energyBreaker =
                catalog.findWeapon("weapon-energy-breaker");
        assertNotNull(energyBreaker);
        assertEquals("EIGHT_DIR", energyBreaker.getVisual().getRenderMode());
        assertEquals(8, energyBreaker.getVisual().getDirectionFrames().size());
        assertEquals(8, energyBreaker.getVisual().getDirectionMuzzleOffsets().size());
        assertEquals(
                -175.24,
                energyBreaker.getVisual().getDirectionMuzzleOffsets().get("S")
                        .getY(),
                0.01
        );
        ArmorWeaponDefinition missile =
                catalog.findWeapon("weapon-missile-swarm");
        assertNotNull(missile);
        assertEquals("EIGHT_DIR", missile.getVisual().getRenderMode());
        assertEquals(8, missile.getVisual().getDirectionFrames().size());
        assertEquals(8, missile.getVisual().getDirectionMuzzleOffsets().size());
        assertEquals(
                -139.4,
                missile.getVisual().getDirectionMuzzleOffsets().get("S")
                        .getY(),
                0.01
        );
        ArmorWeaponDefinition rail =
                catalog.findWeapon("weapon-cannon-rail");
        assertNotNull(rail);
        assertEquals("EIGHT_DIR", rail.getVisual().getRenderMode());
        assertEquals(8, rail.getVisual().getDirectionFrames().size());
        assertEquals(8, rail.getVisual().getDirectionMuzzleOffsets().size());
        assertEquals(
                List.of("S", "SE", "E", "NE", "N", "NW", "W", "SW"),
                rail.getVisual().getDirectionOrder()
        );
        assertTrue(
                rail.getVisual().getDirectionMuzzleOffsets().get("S")
                        .getY() < -150
        );
        ArmorWeaponDefinition flame =
                catalog.findWeapon("weapon-flame-bellows");
        assertNotNull(flame);
        assertEquals("EIGHT_DIR", flame.getVisual().getRenderMode());
        assertEquals(8, flame.getVisual().getDirectionFrames().size());
        assertEquals(8, flame.getVisual().getDirectionMuzzleOffsets().size());
        ArmorWeaponDefinition laser =
                catalog.findWeapon("weapon-laser-helix");
        assertNotNull(laser);
        assertEquals("EIGHT_DIR", laser.getVisual().getRenderMode());
        assertEquals(8, laser.getVisual().getDirectionFrames().size());
        assertEquals(8, laser.getVisual().getDirectionMuzzleOffsets().size());
        assertEquals(
                -158.18,
                laser.getVisual().getDirectionMuzzleOffsets().get("S")
                        .getY(),
                0.01
        );
        assertTrue(LoadoutRules.validateLoadout(
                armor,
                weapon,
                LoadoutRules.resolveArmorStats(armor, 1, List.of())
        ).isEmpty());
    }

    @Test
    void enforcesTheFirstExpansionCompatibilityMatrix() {
        ArmorDefinition wheel = catalog.findArmor("armor-wheel-dart");
        ArmorDefinition hover = catalog.findArmor("armor-hover-kite");
        ArmorDefinition bulwark = catalog.findArmor("armor-track-bulwark");
        ArmorWeaponDefinition vulcan =
                catalog.findWeapon("weapon-autocannon-vulcan");
        ArmorWeaponDefinition flame =
                catalog.findWeapon("weapon-flame-bellows");
        ArmorWeaponDefinition missile =
                catalog.findWeapon("weapon-missile-swarm");
        ArmorWeaponDefinition breaker =
                catalog.findWeapon("weapon-energy-breaker");
        assertNotNull(wheel);
        assertNotNull(hover);
        assertNotNull(bulwark);
        assertNotNull(vulcan);
        assertNotNull(flame);
        assertNotNull(missile);
        assertNotNull(breaker);

        assertTrue(valid(wheel, vulcan));
        assertTrue(valid(wheel, flame));
        assertTrue(valid(hover, weapon));
        assertTrue(valid(bulwark, breaker));
        assertTrue(codes(wheel, weapon).contains("MOUNT_TOO_LOW"));
        assertTrue(codes(hover, breaker).contains("MOUNT_TOO_LOW"));
        assertTrue(codes(hover, missile)
                .contains("ENERGY_CAPACITY_TOO_LOW"));
        assertTrue(codes(armor, breaker).contains("MOUNT_TOO_LOW"));
    }

    @Test
    void addsSecondBatchRolesWithoutReplacingExistingWeaponCycles() {
        ArmorDefinition badger = catalog.findArmor("armor-track-badger");
        ArmorDefinition wheel = catalog.findArmor("armor-wheel-dart");
        ArmorDefinition hover = catalog.findArmor("armor-hover-kite");
        ArmorWeaponDefinition laser =
                catalog.findWeapon("weapon-laser-helix");
        ArmorWeaponDefinition rail =
                catalog.findWeapon("weapon-cannon-rail");
        assertNotNull(badger);
        assertNotNull(wheel);
        assertNotNull(hover);
        assertNotNull(laser);
        assertNotNull(rail);
        assertEquals("LIGHT", badger.getMountCapacity());
        assertTrue(valid(badger, laser));
        assertTrue(valid(wheel, laser));
        assertTrue(valid(hover, rail));
        assertTrue(codes(badger, rail).contains("MOUNT_TOO_LOW"));
        assertEquals("LASER", laser.getWeaponKind());
        assertEquals("SHELL", rail.getWeaponKind());
    }

    @Test
    void definesTwoSharedUpgradeLinesWithoutARegularCap() {
        LoadoutUpgradeCost levelTwo = LoadoutRules.upgradeCost(2);
        LoadoutUpgradeCost levelFive = LoadoutRules.upgradeCost(5);
        LoadoutUpgradeCost levelSix = LoadoutRules.upgradeCost(6);
        assertEquals(60, levelTwo.getMetal());
        assertEquals(1, levelTwo.getCalibrationChips());
        assertEquals(360, levelFive.getMetal());
        assertEquals(3, levelFive.getCrystal());
        assertEquals(472, levelSix.getMetal());
        assertEquals(8, levelSix.getCalibrationChips());
        assertEquals(9999, LoadoutRules.upgradeCost(9999).getTargetLevel());
        assertNull(LoadoutRules.upgradeCost(10000));
        assertEquals(3, LoadoutRules.socketUnlockLevel(0));
        assertEquals(5, LoadoutRules.socketUnlockLevel(1));
        assertEquals(-1, LoadoutRules.socketUnlockLevel(2));
    }

    @Test
    void definesThirtyChipsAcrossTwoSlotSpecificGroups() {
        assertEquals(30, LoadoutRules.chips().size());
        assertEquals(15, LoadoutRules.chipsForSlot("weapon").size());
        assertEquals(15, LoadoutRules.chipsForSlot("armor").size());
        assertChip(
                "chip-weapon-firepower-common",
                "damagePercent",
                0.05
        );
        assertChip(
                "chip-weapon-firepower-prototype",
                "damagePercent",
                0.20
        );
        assertChip(
                "chip-weapon-rate-prototype",
                "fireRatePercent",
                0.20
        );
        assertChip(
                "chip-weapon-penetration-prototype",
                "penetrationFlat",
                20
        );
        assertChip("chip-armor-hp-prototype", "hpPercent", 0.20);
        assertChip(
                "chip-armor-armor-prototype",
                "armorRatingFlat",
                25
        );
        assertChip(
                "chip-armor-energy-prototype",
                "energyCapacityPercent",
                0.25
        );
        assertChip(
                "chip-armor-energy-prototype",
                "energyRegenPercent",
                0.12
        );
        assertTrue(LoadoutRules.acceptsChip(
                "weapon",
                "chip-weapon-firepower-common"
        ));
        assertTrue(!LoadoutRules.acceptsChip(
                "armor",
                "chip-weapon-firepower-common"
        ));
    }

    @Test
    void resolvesArmorAndWeaponStatsWithUnifiedAdditiveBonuses() {
        LoadoutEffectiveStats.ArmorStats armorLevelFive =
                LoadoutRules.resolveArmorStats(
                        armor,
                        5,
                        List.of(
                                "chip-armor-hp-prototype",
                                "chip-armor-armor-prototype"
                        )
                );
        assertClose(1520, armorLevelFive.getMaxHp());
        assertClose(59.8, armorLevelFive.getArmorRating());
        assertClose(120, armorLevelFive.getMoveSpeed());
        assertClose(112, armorLevelFive.getEnergyCapacity());
        assertClose(13.44, armorLevelFive.getEnergyRegen());

        LoadoutEffectiveStats.ArmorStats energyArmor =
                LoadoutRules.resolveArmorStats(
                        armor,
                        5,
                        List.of(
                                "chip-armor-energy-prototype",
                                "chip-armor-energy-prototype"
                        )
                );
        assertClose(162, energyArmor.getEnergyCapacity());
        assertClose(16.32, energyArmor.getEnergyRegen());

        LoadoutEffectiveStats.WeaponStats weaponLevelFive =
                LoadoutRules.resolveWeaponStats(
                        weapon,
                        5,
                        List.of(
                                "chip-weapon-firepower-prototype",
                                "chip-weapon-penetration-prototype"
                        )
                );
        assertClose(133.2, weaponLevelFive.getDamage());
        assertClose(48, weaponLevelFive.getPenetration());
        assertClose(1.2, weaponLevelFive.getAttackInterval());
        assertClose(20, weaponLevelFive.getEnergyCostPerShot());

        LoadoutEffectiveStats.WeaponStats rapidWeapon =
                LoadoutRules.resolveWeaponStats(
                        weapon,
                        1,
                        List.of(
                                "chip-weapon-rate-prototype",
                                "chip-weapon-rate-prototype"
                        )
                );
        assertClose(0.86, rapidWeapon.getAttackInterval());

        armor.setQuality("PROTOTYPE");
        armor.setTier("III");
        weapon.setQuality("PROTOTYPE");
        weapon.setTier("III");
        LoadoutEffectiveStats.ArmorStats prototypeArmor =
                LoadoutRules.resolveArmorStats(armor, 6, List.of());
        LoadoutEffectiveStats.WeaponStats prototypeWeapon =
                LoadoutRules.resolveWeaponStats(weapon, 6, List.of());
        assertClose(2023.74, prototypeArmor.getMaxHp());
        assertClose(53.02, prototypeArmor.getArmorRating());
        assertClose(180.96, prototypeArmor.getMoveSpeed());
        assertClose(170.4, prototypeArmor.getEnergyCapacity());
        assertClose(20.45, prototypeArmor.getEnergyRegen());
        assertClose(176.44, prototypeWeapon.getDamage());
        assertClose(42.53, prototypeWeapon.getPenetration());
    }

    @Test
    void resolvesTheFourMilestonesFromSharedLevels() {
        LoadoutGrowthSnapshot growth = new LoadoutGrowthSnapshot();
        growth.getSlotLevels().put("armor", 5);
        growth.getSlotLevels().put("weapon", 5);
        LoadoutSelection selection = new LoadoutSelection(
                armor.getId(),
                weapon.getId()
        );
        LoadoutEffectiveStats.MilestoneStats milestones =
                LoadoutRules.resolveMilestones(selection, growth);
        assertEquals(5, milestones.getArmorTier());
        assertEquals(5, milestones.getWeaponTier());
        assertClose(0.92, milestones.getIncomingDamageScale());
        assertClose(0.20, milestones.getEmergencyShieldRatio());
        assertEquals(8, milestones.getEmergencyShieldSeconds());
        assertClose(1.12, milestones.getWeaponDamageScale());
        assertEquals(4, milestones.getEveryNthShot());
        assertClose(1.60, milestones.getNthShotScale());

        LoadoutEffectiveStats.MilestoneStats empty =
                LoadoutRules.resolveMilestones(
                        new LoadoutSelection(null, null),
                        growth
                );
        assertEquals(0, empty.getArmorTier());
        assertEquals(0, empty.getWeaponTier());
    }

    @Test
    void rejectsMountEnergyAndUnsupportedHumanoidExecution() {
        LoadoutEffectiveStats.ArmorStats baseArmor =
                LoadoutRules.resolveArmorStats(armor, 1, List.of());
        weapon.setRequiredMount("HEAVY");
        assertIssue(
                LoadoutRules.validateLoadout(armor, weapon, baseArmor),
                "MOUNT_TOO_LOW"
        );
        weapon.setRequiredMount("STANDARD");
        weapon.getBase().setEnergyCostPerShot(120);
        assertIssue(
                LoadoutRules.validateLoadout(armor, weapon, baseArmor),
                "ENERGY_CAPACITY_TOO_LOW"
        );
        armor.setMovementType("BIPED");
        armor.setWeaponMountMode("FIXED_EIGHT_DIR");
        List<String> codes = LoadoutRules.validateLoadout(
                armor,
                weapon,
                baseArmor
        ).stream()
                .map(LoadoutCompatibilityIssue::getCode)
                .collect(Collectors.toList());
        assertTrue(codes.contains("UNSUPPORTED_MOVEMENT_TYPE"));
        assertTrue(codes.contains("UNSUPPORTED_WEAPON_MOUNT_MODE"));
        assertThrows(
                IllegalArgumentException.class,
                () -> LoadoutRules.resolveWeaponStats(
                        weapon,
                        1,
                        List.of("chip-armor-hp-common")
                )
        );
    }

    @Test
    void appliesArmorMitigationAndFourthShotInDocumentedOrder() {
        LoadoutEffectiveStats.ArmorStats armorStats =
                LoadoutRules.resolveArmorStats(armor, 1, List.of());
        LoadoutEffectiveStats.WeaponStats weaponStats =
                LoadoutRules.resolveWeaponStats(weapon, 1, List.of());
        LoadoutEffectiveStats.MilestoneStats milestones =
                new LoadoutEffectiveStats.MilestoneStats(
                        5,
                        5,
                        0.92,
                        0.20,
                        8,
                        1.12,
                        4,
                        1.60
                );
        LoadoutShotDamage shotFour = LoadoutRules.resolveShotDamage(
                weaponStats,
                armorStats,
                milestones,
                milestones,
                4
        );
        assertClose(161.28, shotFour.getOutgoingDamage());
        assertClose(5, shotFour.getEffectiveArmor());
        assertClose(153.6, shotFour.getAfterArmorDamage());
        assertClose(141.31, shotFour.getFinalDamage());

        LoadoutShotDamage shotThree = LoadoutRules.resolveShotDamage(
                weaponStats,
                armorStats,
                milestones,
                milestones,
                3
        );
        assertClose(100.8, shotThree.getOutgoingDamage());
    }

    private void assertChip(
            String chipId,
            String stat,
            double expected
    ) {
        LoadoutChipDefinition chip = LoadoutRules.chip(chipId);
        assertNotNull(chip, chipId);
        double actual = chip.getEffects().stream()
                .filter(effect -> stat.equals(effect.getStat()))
                .mapToDouble(LoadoutChipDefinition.Effect::getValue)
                .findFirst()
                .orElseThrow();
        assertClose(expected, actual);
    }

    private boolean valid(
            ArmorDefinition armorDefinition,
            ArmorWeaponDefinition weaponDefinition
    ) {
        LoadoutEffectiveStats.ArmorStats stats =
                LoadoutRules.resolveArmorStats(armorDefinition, 1, List.of());
        return LoadoutRules.validateLoadout(
                armorDefinition,
                weaponDefinition,
                stats
        ).isEmpty();
    }

    private List<String> codes(
            ArmorDefinition armorDefinition,
            ArmorWeaponDefinition weaponDefinition
    ) {
        LoadoutEffectiveStats.ArmorStats stats =
                LoadoutRules.resolveArmorStats(armorDefinition, 1, List.of());
        return LoadoutRules.validateLoadout(
                armorDefinition,
                weaponDefinition,
                stats
        ).stream().map(LoadoutCompatibilityIssue::getCode)
                .collect(Collectors.toList());
    }

    private void assertIssue(
            List<LoadoutCompatibilityIssue> issues,
            String code
    ) {
        assertTrue(
                issues.stream().anyMatch(issue -> code.equals(issue.getCode())),
                "缺少兼容错误：" + code
        );
    }

    private void assertClose(double expected, double actual) {
        assertEquals(expected, actual, 0.0001);
    }
}
