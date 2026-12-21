package com.zjzz.server;

import com.zjzz.server.manager.BattleRewardManager;
import com.zjzz.server.model.BattleReward;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BattleRewardManagerTest {

    private final BattleRewardManager rewards = new BattleRewardManager();

    @Test
    void resolvesLongestPrefixAndKeepsPreviewCatalogAuthoritative() {
        BattleReward campaignVictory = rewards.rewardFor(
                "p0-01-highway-checkpoint",
                "VICTORY"
        );
        BattleReward relayVictory = rewards.rewardFor(
                "p1-01-wasteland-relay",
                "VICTORY"
        );
        BattleReward arenaDefeat = rewards.rewardFor(
                "p1-arena-test",
                "DEFEAT"
        );

        assertEquals(100, campaignVictory.getMetal());
        assertEquals(10, campaignVictory.getCrystal());
        assertEquals(1, campaignVictory.getCalibrationChips());
        assertEquals(80, relayVictory.getMetal());
        assertEquals(5, relayVictory.getCrystal());
        assertEquals(1, relayVictory.getCalibrationChips());
        assertEquals(25, arenaDefeat.getMetal());
        assertEquals(0, arenaDefeat.getCrystal());
        assertEquals(0, arenaDefeat.getCalibrationChips());
        assertEquals(
                "p0.4",
                rewards.catalog().getVersion()
        );
        assertEquals(
                campaignVictory.getMetal(),
                rewards.catalog().getRules().stream()
                        .filter(rule -> rule.getPrefix().isEmpty())
                        .findFirst()
                        .orElseThrow()
                        .getVictory()
                        .getMetal()
        );
    }

    @Test
    void resolvesDeterministicChipMilestones() {
        BattleReward firstClear = rewards.rewardFor(
                "p0-01-highway-checkpoint",
                "VICTORY",
                0
        );
        BattleReward repeatClear = rewards.rewardFor(
                "p0-01-highway-checkpoint",
                "VICTORY",
                1
        );
        BattleReward refined = rewards.rewardFor(
                "p1-01-wasteland-relay",
                "VICTORY",
                0
        );
        BattleReward advanced = rewards.rewardFor(
                "p1-02-supply-recovery",
                "VICTORY",
                0
        );
        BattleReward prototype = rewards.rewardFor(
                "p1-02-supply-recovery",
                "VICTORY",
                4
        );

        assertEquals(6, firstClear.getChipRewards().size());
        assertEquals(
                1,
                firstClear.getChipRewards().get("chip-armor-hp-fine")
        );
        assertTrue(repeatClear.getChipRewards().isEmpty());
        assertEquals(
                1,
                refined.getChipRewards().get("chip-weapon-rate-rare")
        );
        assertEquals(
                1,
                advanced.getChipRewards().get(
                        "chip-armor-energy-advanced"
                )
        );
        assertEquals(
                1,
                prototype.getChipRewards().get(
                        "chip-weapon-penetration-prototype"
                )
        );
    }
}
