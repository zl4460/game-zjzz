package com.zjzz.server.model;

import com.zjzz.server.model.CampaignCatalog.RewardBundle;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public class CampaignBattleSettleResponse {

    private String battleId;
    private String result;
    private String rating;
    private RewardBundle repeatReward = new RewardBundle();
    private List<String> newlyAvailableRatingRewards = new ArrayList<>();
    private List<String> completedQuestIds = new ArrayList<>();
    private List<CampaignOverviewResponse.QuestView> quests =
            new ArrayList<>();
    private Instant settledAt;

    public CampaignBattleSettleResponse() {
    }

    public CampaignBattleSettleResponse(
            String battleId,
            String result,
            String rating,
            RewardBundle repeatReward,
            List<String> newlyAvailableRatingRewards,
            List<String> completedQuestIds,
            List<CampaignOverviewResponse.QuestView> quests,
            Instant settledAt
    ) {
        this.battleId = battleId;
        this.result = result;
        this.rating = rating;
        this.repeatReward = repeatReward;
        this.newlyAvailableRatingRewards =
                new ArrayList<>(newlyAvailableRatingRewards);
        this.completedQuestIds = new ArrayList<>(completedQuestIds);
        this.quests = new ArrayList<>(quests);
        this.settledAt = settledAt;
    }

    public String getBattleId() {
        return battleId;
    }

    public void setBattleId(String battleId) {
        this.battleId = battleId;
    }

    public String getResult() {
        return result;
    }

    public void setResult(String result) {
        this.result = result;
    }

    public String getRating() {
        return rating;
    }

    public void setRating(String rating) {
        this.rating = rating;
    }

    public RewardBundle getRepeatReward() {
        return repeatReward;
    }

    public void setRepeatReward(RewardBundle repeatReward) {
        this.repeatReward = repeatReward == null
                ? new RewardBundle()
                : repeatReward;
    }

    public List<String> getNewlyAvailableRatingRewards() {
        return newlyAvailableRatingRewards;
    }

    public void setNewlyAvailableRatingRewards(
            List<String> newlyAvailableRatingRewards
    ) {
        this.newlyAvailableRatingRewards =
                newlyAvailableRatingRewards == null
                        ? new ArrayList<>()
                        : new ArrayList<>(newlyAvailableRatingRewards);
    }

    public List<String> getCompletedQuestIds() {
        return completedQuestIds;
    }

    public void setCompletedQuestIds(List<String> completedQuestIds) {
        this.completedQuestIds = completedQuestIds == null
                ? new ArrayList<>()
                : new ArrayList<>(completedQuestIds);
    }

    public List<CampaignOverviewResponse.QuestView> getQuests() {
        return quests;
    }

    public void setQuests(
            List<CampaignOverviewResponse.QuestView> quests
    ) {
        this.quests = quests == null
                ? new ArrayList<>()
                : new ArrayList<>(quests);
    }

    public Instant getSettledAt() {
        return settledAt;
    }

    public void setSettledAt(Instant settledAt) {
        this.settledAt = settledAt;
    }
}
