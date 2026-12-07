package com.zjzz.server.manager;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.auth.AuthTokenManager;
import com.zjzz.server.auth.DevLoginRequest;
import com.zjzz.server.auth.LoginResponse;
import com.zjzz.server.auth.PlayerSummary;
import com.zjzz.server.repository.PlayerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DevAuthManager {

    private final PlayerRepository players;
    private final AuthTokenManager tokens;

    public DevAuthManager(PlayerRepository players, AuthTokenManager tokens) {
        this.players = players;
        this.tokens = tokens;
    }

    @Transactional
    public LoginResponse login(DevLoginRequest request) {
        String playerKey = normalized(request.getPlayerKey());
        if (playerKey == null || !playerKey.matches("[A-Za-z0-9_-]{1,48}")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "DEV_PLAYER_KEY_INVALID",
                    "playerKey 只能包含字母、数字、下划线和短横线"
            );
        }
        String nickname = normalized(request.getNickname());
        if (nickname == null) {
            nickname = "开发机师-" + playerKey;
        }
        if (nickname.length() > 64) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "NICKNAME_INVALID",
                    "昵称不能超过 64 个字符"
            );
        }
        PlayerRepository.PlayerRecord player = players.findOrCreate(
                "dev:" + playerKey,
                nickname
        );
        if (player == null || !"ACTIVE".equals(player.getStatus())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "PLAYER_BANNED",
                    "玩家已被封禁"
            );
        }
        return new LoginResponse(
                tokens.issue(player.getId()),
                tokens.getTokenTtlSeconds(),
                new PlayerSummary(player.getId(), player.getNickname())
        );
    }

    private String normalized(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
