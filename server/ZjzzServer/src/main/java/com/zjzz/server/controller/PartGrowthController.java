package com.zjzz.server.controller;

import com.zjzz.server.api.ApiResponses;
import com.zjzz.server.api.ApiSuccessResponse;
import com.zjzz.server.auth.AuthInterceptor;
import com.zjzz.server.manager.PartGrowthManager;
import com.zjzz.server.model.ChipSocketRequest;
import com.zjzz.server.model.PartActionResponse;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1")
public class PartGrowthController {

    private final PartGrowthManager growth;

    public PartGrowthController(PartGrowthManager growth) {
        this.growth = growth;
    }

    @PostMapping("/hangar/slots/{slotKey}/upgrade")
    public ApiSuccessResponse<PartActionResponse> upgrade(
            @PathVariable String slotKey,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                growth.upgrade(playerId, slotKey),
                request
        );
    }

    @PutMapping("/parts/{partId}/sockets/{socketIndex}")
    public ApiSuccessResponse<PartActionResponse> equipChip(
            @PathVariable String partId,
            @PathVariable int socketIndex,
            @RequestBody ChipSocketRequest body,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                growth.equipChip(
                        playerId,
                        partId,
                        socketIndex,
                        body == null ? null : body.getChipId()
                ),
                request
        );
    }

    @DeleteMapping("/parts/{partId}/sockets/{socketIndex}")
    public ApiSuccessResponse<PartActionResponse> removeChip(
            @PathVariable String partId,
            @PathVariable int socketIndex,
            HttpServletRequest request
    ) {
        long playerId = AuthInterceptor.requirePlayerId(request);
        return ApiResponses.success(
                growth.removeChip(playerId, partId, socketIndex),
                request
        );
    }
}
