package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.LoadoutBattleManager;
import com.zjzz.server.model.BattleStartRequest;
import com.zjzz.server.model.BattleStartResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/loadout/battles")
public class LoadoutBattleController {

    private final LoadoutBattleManager battles;

    public LoadoutBattleController(LoadoutBattleManager battles) {
        this.battles = battles;
    }

    @PostMapping
    public ApiSuccessResponse<BattleStartResponse> start(
            @RequestBody BattleStartRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                battles.start(playerId, body),
                request
        );
    }
}
