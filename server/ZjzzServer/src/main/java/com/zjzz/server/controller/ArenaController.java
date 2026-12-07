package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.ArenaManager;
import com.zjzz.server.model.ArenaBoardResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/arena")
public class ArenaController {

    private final ArenaManager arena;

    public ArenaController(ArenaManager arena) {
        this.arena = arena;
    }

    @GetMapping("/opponents")
    public ApiSuccessResponse<ArenaBoardResponse> opponents(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(arena.opponents(playerId), request);
    }
}
