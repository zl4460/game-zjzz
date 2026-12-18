package com.zjzz.server.controller;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.LoadoutManager;
import com.zjzz.server.model.LoadoutBlueprintSaveRequest;
import com.zjzz.server.model.LoadoutChipSocketRequest;
import com.zjzz.server.model.LoadoutStateResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/loadout")
public class LoadoutController {

    private final LoadoutManager loadouts;

    public LoadoutController(LoadoutManager loadouts) {
        this.loadouts = loadouts;
    }

    @GetMapping("/state")
    public ApiSuccessResponse<LoadoutStateResponse> state(
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(loadouts.loadState(playerId), request);
    }

    @PutMapping("/blueprints/{id}")
    public ApiSuccessResponse<LoadoutStateResponse> save(
            @PathVariable long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @RequestBody LoadoutBlueprintSaveRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                loadouts.saveBlueprint(
                        playerId,
                        id,
                        parseVersion(ifMatch),
                        body
                ),
                request
        );
    }

    @PostMapping("/slots/{slot}/upgrade")
    public ApiSuccessResponse<LoadoutStateResponse> upgrade(
            @PathVariable String slot,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                loadouts.upgrade(playerId, slot),
                request
        );
    }

    @PutMapping("/items/{itemId}/sockets/{socketIndex}")
    public ApiSuccessResponse<LoadoutStateResponse> equipChip(
            @PathVariable String itemId,
            @PathVariable int socketIndex,
            @RequestBody LoadoutChipSocketRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                loadouts.equipChip(
                        playerId,
                        itemId,
                        socketIndex,
                        body == null ? null : body.getChipId()
                ),
                request
        );
    }

    @DeleteMapping("/items/{itemId}/sockets/{socketIndex}")
    public ApiSuccessResponse<LoadoutStateResponse> removeChip(
            @PathVariable String itemId,
            @PathVariable int socketIndex,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                loadouts.removeChip(playerId, itemId, socketIndex),
                request
        );
    }

    private long parseVersion(String ifMatch) {
        if (ifMatch == null) {
            throw new ApiException(
                    HttpStatus.PRECONDITION_REQUIRED,
                    "LOADOUT_VERSION_REQUIRED",
                    "保存两槽位蓝图必须提供 If-Match"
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
                "LOADOUT_VERSION_INVALID",
                "If-Match 必须是蓝图版本号"
        );
    }
}
