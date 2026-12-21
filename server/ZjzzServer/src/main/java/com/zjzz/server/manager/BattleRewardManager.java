package com.zjzz.server.manager;

import com.zjzz.server.model.BattleReward;
import com.zjzz.server.model.BattleRewardCatalog;
import com.zjzz.server.model.BattleRewardMilestone;
import com.zjzz.server.model.BattleRewardRule;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Single authority for battle preview and settlement rewards.
 */
@Service
public class BattleRewardManager {

    public static final String CALIBRATION_CHIP_ID = "calibration_chip";
    public static final String REWARD_VERSION = "p0.4";

    private static final List<String> ARMOR_CHIP_FAMILIES = List.of(
            "chip-armor-hp",
            "chip-armor-armor",
            "chip-armor-energy"
    );
    private static final List<String> WEAPON_CHIP_FAMILIES = List.of(
            "chip-weapon-firepower",
            "chip-weapon-rate",
            "chip-weapon-penetration"
    );

    private static final List<BattleRewardRule> RULES = List.of(
            new BattleRewardRule(
                    "p1-arena-",
                    new BattleReward(60, 4, 1),
                    new BattleReward(25, 0, 0)
            ),
            new BattleRewardRule(
                    "p0-01-highway-checkpoint",
                    new BattleReward(100, 10, 1),
                    new BattleReward(30, 0, 0),
                    List.of(new BattleRewardMilestone(
                            0,
                            "首通：改良芯片×6",
                            rewardWithChips(100, 10, 1, "fine")
                    ))
            ),
            new BattleRewardRule(
                    "p1-01-wasteland-relay",
                    new BattleReward(80, 5, 1),
                    new BattleReward(35, 0, 0),
                    List.of(new BattleRewardMilestone(
                            0,
                            "首通：精工芯片×6",
                            rewardWithChips(80, 5, 1, "rare")
                    ))
            ),
            new BattleRewardRule(
                    "p1-02-supply-recovery",
                    new BattleReward(80, 5, 1),
                    new BattleReward(35, 0, 0),
                    List.of(
                            new BattleRewardMilestone(
                                    0,
                                    "首通：尖端芯片×6",
                                    rewardWithChips(80, 5, 1, "advanced")
                            ),
                            new BattleRewardMilestone(
                                    4,
                                    "第5次通关：原型芯片×6",
                                    rewardWithChips(80, 5, 1, "prototype")
                            )
                    )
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
        return rewardFor(stageId, result, Integer.MIN_VALUE);
    }

    public BattleReward rewardFor(
            String stageId,
            String result,
            int completedBefore
    ) {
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
        if (!"VICTORY".equals(result)) {
            return matched.getDefeat();
        }
        for (BattleRewardMilestone milestone : matched.getMilestones()) {
            if (milestone.getCompletedBefore() == completedBefore) {
                return milestone.getReward();
            }
        }
        return matched.getVictory();
    }

    private static BattleReward rewardWithChips(
            long metal,
            long crystal,
            int calibrationChips,
            String qualitySuffix
    ) {
        Map<String, Integer> chips = new LinkedHashMap<>();
        for (String family : ARMOR_CHIP_FAMILIES) {
            chips.put(family + "-" + qualitySuffix, 1);
        }
        for (String family : WEAPON_CHIP_FAMILIES) {
            chips.put(family + "-" + qualitySuffix, 1);
        }
        return new BattleReward(
                metal,
                crystal,
                calibrationChips,
                chips
        );
    }
}
