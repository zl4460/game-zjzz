package com.zjzz.server;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.manager.CampaignCatalogManager;
import com.zjzz.server.manager.CampaignRules;
import com.zjzz.server.model.CampaignCatalog.FuelConfig;
import com.zjzz.server.model.CampaignCatalog.RatingCondition;
import com.zjzz.server.model.CampaignCatalog.RatingRuleSet;
import com.zjzz.server.model.CampaignCatalog.StageModeDefinition;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CampaignRulesTest {

    private final CampaignCatalogManager catalog =
            new CampaignCatalogManager(new ObjectMapper());

    @Test
    void loadsTheDigitalCampaignCatalogWithoutBindingToCurrentEquipment() {
        assertEquals("campaign-v1", catalog.catalog().getVersion());
        assertEquals(3, catalog.stages().size());
        assertEquals(4, catalog.quests().size());
        assertEquals(80, catalog.catalog().getFuel().getInitial());
        assertEquals(600, catalog.catalog().getFuel().getSecondsPerPoint());
        assertNotNull(catalog.stage("chapter-1-01-highway-checkpoint"));
        assertEquals(
                "p0-01-highway-checkpoint",
                catalog.stage("chapter-1-01-highway-checkpoint")
                        .getBattleStageId()
        );
        StageModeDefinition normal = catalog.mode(
                "chapter-1-01-highway-checkpoint",
                "NORMAL"
        );
        assertEquals(10, normal.getFuelCost());
        assertFalse(normal.isRequiresNormalClear());
        assertTrue(catalog.mode(
                "chapter-1-01-highway-checkpoint",
                "ELITE"
        ).isRequiresNormalClear());
    }

    @Test
    void recoversFuelLazilyAndStopsAtTheNaturalCap() {
        FuelConfig config = catalog.catalog().getFuel();
        Instant start = Instant.parse("2026-12-23T00:00:00Z");

        CampaignRules.FuelRecovery afterTenMinutes =
                CampaignRules.recover(40, start, config, start.plusSeconds(600));
        assertEquals(41, afterTenMinutes.getFuel());
        assertEquals(start.plusSeconds(600), afterTenMinutes.getRecoveryAnchorAt());
        assertFalse(afterTenMinutes.isFull());
        assertEquals(600, afterTenMinutes.getSecondsToNextPoint());

        CampaignRules.FuelRecovery overflow =
                CampaignRules.recover(79, start, config, start.plusSeconds(1800));
        assertEquals(80, overflow.getFuel());
        assertTrue(overflow.isFull());
        assertEquals(
                start.plusSeconds(1800),
                overflow.getRecoveryAnchorAt()
        );

        CampaignRules.FuelRecovery alreadyFull =
                CampaignRules.recover(80, start, config, start.plusSeconds(3600));
        assertEquals(80, alreadyFull.getFuel());
        assertTrue(alreadyFull.isFull());
        assertEquals(
                start.plusSeconds(3600),
                alreadyFull.getRecoveryAnchorAt()
        );
    }

    @Test
    void evaluatesThreeRatingsFromPublishedStageConditions() {
        RatingRuleSet rules = catalog.mode(
                "chapter-1-01-highway-checkpoint",
                "NORMAL"
        ).getRatingRules();

        assertEquals(
                "PERFECT",
                CampaignRules.rating(
                        rules,
                        true,
                        100000,
                        0.9,
                        true,
                        0,
                        0,
                        0
                )
        );
        assertEquals(
                "EXCELLENT",
                CampaignRules.rating(
                        rules,
                        true,
                        150000,
                        0.5,
                        true,
                        0,
                        0,
                        0
                )
        );
        assertEquals(
                "CLEAR",
                CampaignRules.rating(
                        rules,
                        true,
                        200000,
                        0.5,
                        true,
                        0,
                        0,
                        0
                )
        );
        assertNull(CampaignRules.rating(
                rules,
                false,
                100000,
                1,
                true,
                1,
                1,
                0
        ));
        assertEquals(3, CampaignRules.ratingRank("PERFECT"));
        assertEquals(2, CampaignRules.ratingRank("EXCELLENT"));
        assertEquals(1, CampaignRules.ratingRank("CLEAR"));
        assertEquals(0, CampaignRules.ratingRank(null));
        assertEquals(
                "PERFECT",
                CampaignRules.betterRating("CLEAR", "PERFECT")
        );
        assertEquals(
                "PERFECT",
                CampaignRules.betterRating("PERFECT", "CLEAR")
        );
    }

    @Test
    void requiresEveryConfiguredConditionForHigherRatings() {
        RatingRuleSet rules = new RatingRuleSet();
        RatingCondition duration = new RatingCondition();
        duration.setType("MAX_DURATION");
        duration.setValue(1000);
        RatingCondition optional = new RatingCondition();
        optional.setType("OPTIONAL_OBJECTIVE_RATIO");
        optional.setValue(1);
        rules.setExcellent(List.of(duration));
        rules.setPerfect(List.of(duration, optional));

        assertEquals(
                "EXCELLENT",
                CampaignRules.rating(
                        rules,
                        true,
                        900,
                        1,
                        true,
                        1,
                        2,
                        0
                )
        );
        assertEquals(
                "PERFECT",
                CampaignRules.rating(
                        rules,
                        true,
                        900,
                        1,
                        true,
                        2,
                        2,
                        0
                )
        );
    }
}
