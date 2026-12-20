package com.zjzz.server.manager;

import com.zjzz.server.model.BattleReward;
import com.zjzz.server.model.BattleRewardCatalog;
import com.zjzz.server.model.BattleRewardRule;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Single authority for battle preview and settlement rewards.
 */
@Service
public class BattleRewardManager {

    public static final String CALIBRATION_CHIP_ID = "calibration_chip";
    public static final String REWARD_VERSION = "p0.3";

    private static final List<BattleRewardRule> RULES = List.of(
            new BattleRewardRule(
                    "p1-arena-",
                    new BattleReward(60, 4, 1),
                    new BattleReward(25, 0, 0)
            ),
            new BattleRewardRule(
                    "p1-",
                    new BattleReward(80, 5, 1),
                    new BattleReward(35, 0, 0)
            ),
            new BattleRewardRule(
                    "",
                    new BattleReward(100, 10, 1),
                    new BattleReward(30, 0, 0)
            )
    );
    private final BattleRewardCatalog catalog =
            new BattleRewardCatalog(REWARD_VERSION, RULES);

    public BattleRewardCatalog catalog() {
        return catalog;
    }

    public BattleReward rewardFor(String stageId, String result) {
        String normalizedStageId = stageId == null ? "" : stageId;
        BattleRewardRule matched = RULES.get(RULES.size() - 1);
        for (BattleRewardRule rule : RULES) {
            if (!normalizedStageId.startsWith(rule.getPrefix())) {
                continue;
            }
            if (rule.getPrefix().length() > matched.getPrefix().length()) {
                matched = rule;
            }
        }
        return "VICTORY".equals(result)
                ? matched.getVictory()
                : matched.getDefeat();
    }
}
