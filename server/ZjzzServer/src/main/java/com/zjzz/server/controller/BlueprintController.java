package com.zjzz.server.controller;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.PlayerStateManager;
import com.zjzz.server.model.BlueprintResponse;
import com.zjzz.server.model.BlueprintSaveRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/blueprints")
public class BlueprintController {

    private final PlayerStateManager playerState;

    public BlueprintController(PlayerStateManager playerState) {
        this.playerState = playerState;
    }

    @PutMapping("/{id}")
    public ApiSuccessResponse<BlueprintResponse> save(
            @PathVariable long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @RequestBody BlueprintSaveRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                playerState.save(playerId, id, parseVersion(ifMatch), body),
                request
        );
    }

    private long parseVersion(String ifMatch) {
        if (ifMatch == null) {
            throw new ApiException(
                    HttpStatus.PRECONDITION_REQUIRED,
                    "BLUEPRINT_VERSION_REQUIRED",
                    "保存蓝图必须提供 If-Match"
            );
        }
        String normalized = ifMatch.trim();
        if (normalized.startsWith("\"") && normalized.endsWith("\"")) {
            normalized = normalized.substring(1, normalized.length() - 1);
        }
        try {
            long version = Long.parseLong(normalized);
            if (version >= 0) {
                return version;
            }
        } catch (NumberFormatException ignored) {
            // 统一返回稳定错误码。
        }
        throw new ApiException(
                HttpStatus.BAD_REQUEST,
                "BLUEPRINT_VERSION_INVALID",
                "If-Match 必须是蓝图版本号"
        );
    }
}
