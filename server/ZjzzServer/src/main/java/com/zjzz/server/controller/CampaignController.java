package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.CampaignManager;
import com.zjzz.server.model.CampaignBattleSettleRequest;
import com.zjzz.server.model.CampaignBattleSettleResponse;
import com.zjzz.server.model.CampaignBattleStartRequest;
import com.zjzz.server.model.CampaignBattleStartResponse;
import com.zjzz.server.model.CampaignClaimResponse;
import com.zjzz.server.model.CampaignOverviewResponse;
import com.zjzz.server.model.CampaignOverviewResponse.QuestView;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/campaign")
public class CampaignController {

    private final CampaignManager campaign;

    public CampaignController(CampaignManager campaign) {
        this.campaign = campaign;
    }

    @GetMapping("/overview")
    public ApiSuccessResponse<CampaignOverviewResponse> overview(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                campaign.overview(playerId),
                request
        );
    }

    @PostMapping("/stages/{stageId}/battles")
    public ApiSuccessResponse<CampaignBattleStartResponse> startBattle(
            @PathVariable String stageId,
            @RequestBody CampaignBattleStartRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                campaign.startBattle(playerId, stageId, body),
                request
        );
    }

    @PostMapping("/battles/{battleId}/settle")
    public ApiSuccessResponse<CampaignBattleSettleResponse> settleBattle(
            @PathVariable String battleId,
            @RequestBody CampaignBattleSettleRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                campaign.settleBattle(playerId, battleId, body),
                request
        );
    }

    @PostMapping(
            "/stages/{stageId}/modes/{mode}/ratings/{rating}/claim"
    )
    public ApiSuccessResponse<CampaignClaimResponse> claimRatingReward(
            @PathVariable String stageId,
            @PathVariable String mode,
            @PathVariable String rating,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                campaign.claimRatingReward(
                        playerId,
                        stageId,
                        mode,
                        rating
                ),
                request
        );
    }

    @PostMapping("/quests/{questId}/accept")
    public ApiSuccessResponse<QuestView> acceptQuest(
            @PathVariable String questId,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                campaign.acceptQuest(playerId, questId),
                request
        );
    }
}
