package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.ProgressManager;
import com.zjzz.server.model.ProgressActionResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/progress")
public class ProgressController {

    private final ProgressManager progress;

    public ProgressController(ProgressManager progress) {
        this.progress = progress;
    }

    @PostMapping("/repair")
    public ApiSuccessResponse<ProgressActionResponse> repair(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(progress.repair(playerId), request);
    }

    @PostMapping("/upgrade")
    public ApiSuccessResponse<ProgressActionResponse> upgrade(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(progress.upgrade(playerId), request);
    }

    @PostMapping("/supply")
    public ApiSuccessResponse<ProgressActionResponse> supply(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(progress.claimSupply(playerId), request);
    }
}
