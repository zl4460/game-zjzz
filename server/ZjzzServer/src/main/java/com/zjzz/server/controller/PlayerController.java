package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.PlayerStateManager;
import com.zjzz.server.model.PlayerStateResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/player")
public class PlayerController {

    private final PlayerStateManager playerState;

    public PlayerController(PlayerStateManager playerState) {
        this.playerState = playerState;
    }

    @GetMapping("/state")
    public ApiSuccessResponse<PlayerStateResponse> state(HttpServletRequest request) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(playerState.load(playerId), request);
    }
}
