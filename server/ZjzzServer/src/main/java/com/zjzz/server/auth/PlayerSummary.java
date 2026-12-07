package com.zjzz.server.auth;

public class PlayerSummary {

    private final long id;
    private final String nickname;

    public PlayerSummary(long id, String nickname) {
        this.id = id;
        this.nickname = nickname;
    }

    public long getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }
}
