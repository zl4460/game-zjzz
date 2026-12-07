package com.zjzz.server.auth;

public class LoginResponse {

    private final String accessToken;
    private final long expiresIn;
    private final PlayerSummary player;

    public LoginResponse(String accessToken, long expiresIn, PlayerSummary player) {
        this.accessToken = accessToken;
        this.expiresIn = expiresIn;
        this.player = player;
    }

    public String getAccessToken() {
        return accessToken;
    }

    public long getExpiresIn() {
        return expiresIn;
    }

    public PlayerSummary getPlayer() {
        return player;
    }
}
