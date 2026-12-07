package com.zjzz.server.model;

import java.util.List;

public class ArenaBoardResponse {

    private final int arenaRating;
    private final List<ArenaOpponentResponse> opponents;

    public ArenaBoardResponse(
            int arenaRating,
            List<ArenaOpponentResponse> opponents
    ) {
        this.arenaRating = arenaRating;
        this.opponents = opponents;
    }

    public int getArenaRating() {
        return arenaRating;
    }

    public List<ArenaOpponentResponse> getOpponents() {
        return opponents;
    }
}
