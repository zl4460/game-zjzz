package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.BattleManager;
import com.zjzz.server.model.BattleSettleRequest;
import com.zjzz.server.model.BattleSettleResponse;
import com.zjzz.server.model.BattleStartRequest;
import com.zjzz.server.model.BattleStartResponse;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/battles")
public class BattleController {

    private final BattleManager battles;

    public BattleController(BattleManager battles) {
        this.battles = battles;
    }

    @PostMapping
    public ApiSuccessResponse<BattleStartResponse> start(
            @RequestBody BattleStartRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(battles.start(playerId, body), request);
    }

    @PostMapping("/{battleId}/settle")
    public ApiSuccessResponse<BattleSettleResponse> settle(
            @PathVariable String battleId,
            @RequestBody BattleSettleRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                battles.settle(playerId, battleId, body),
                request
        );
    }
}
