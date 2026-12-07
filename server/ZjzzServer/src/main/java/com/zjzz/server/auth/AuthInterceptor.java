package com.zjzz.server.auth;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.repository.PlayerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

@Component
public class AuthInterceptor implements HandlerInterceptor {

    public static final String PLAYER_ID_ATTRIBUTE = "zjzz.playerId";

    private final AuthTokenManager tokenManager;
    private final PlayerRepository players;

    public AuthInterceptor(AuthTokenManager tokenManager, PlayerRepository players) {
        this.tokenManager = tokenManager;
        this.players = players;
    }

    @Override
    public boolean preHandle(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler
    ) {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_REQUIRED",
                    "缺少访问令牌"
            );
        }
        long playerId = tokenManager.verify(authorization.substring(7).trim());
        PlayerRepository.PlayerRecord player = players.findById(playerId);
        if (player == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_TOKEN_INVALID",
                    "玩家不存在"
            );
        }
        if (!"ACTIVE".equals(player.getStatus())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "PLAYER_BANNED",
                    "玩家已被封禁"
            );
        }
        request.setAttribute(PLAYER_ID_ATTRIBUTE, playerId);
        return true;
    }

    public static long requirePlayerId(HttpServletRequest request) {
        Object value = request.getAttribute(PLAYER_ID_ATTRIBUTE);
        if (!(value instanceof Long)) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_REQUIRED",
                    "缺少玩家身份"
            );
        }
        return (Long) value;
    }
}
