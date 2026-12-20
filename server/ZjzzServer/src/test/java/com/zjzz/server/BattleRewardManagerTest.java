package com.zjzz.server;

import com.zjzz.server.manager.BattleRewardManager;
import com.zjzz.server.model.BattleReward;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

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
                "p0.3",
                rewards.catalog().getVersion()
        );
        assertEquals(
                campaignVictory.getMetal(),
                rewards.catalog().getRules().get(2)
                        .getVictory().getMetal()
        );
    }
}
