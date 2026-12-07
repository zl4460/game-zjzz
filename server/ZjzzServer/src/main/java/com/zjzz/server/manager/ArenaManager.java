package com.zjzz.server.manager;

import com.zjzz.server.model.ArenaBoardResponse;
import com.zjzz.server.model.ArenaOpponentResponse;
import com.zjzz.server.repository.BlueprintRepository;
import com.zjzz.server.repository.ProgressRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class ArenaManager {

    private final PlayerStateManager playerState;
    private final BlueprintRepository blueprints;
    private final ProgressRepository progress;

    public ArenaManager(
            PlayerStateManager playerState,
            BlueprintRepository blueprints,
            ProgressRepository progress
    ) {
        this.playerState = playerState;
        this.blueprints = blueprints;
        this.progress = progress;
    }

    @Transactional
    public ArenaBoardResponse opponents(long playerId) {
        playerState.requirePlayer(playerId);
        ProgressRepository.Snapshot state = progress.load(playerId);
        BlueprintRepository.StoredBlueprint blueprint = blueprints.findLatest(playerId);
        int playerPower = blueprint == null
                ? 180
                : (int) Math.round(
                        blueprint.getStats().getHp() * 0.55
                                + blueprint.getStats().getFirepower() * 2.2
                );
        String[] ids = {"sentinel", "hammer", "storm"};
        String[] names = {"边境哨兵", "重锤工坊", "雷暴机群"};
        int[] offsets = {-35, 20, 75};
        List<ArenaOpponentResponse> result = new ArrayList<>();
        for (int index = 0; index < ids.length; index += 1) {
            result.add(new ArenaOpponentResponse(
                    ids[index],
                    names[index],
                    Math.max(800, state.getArenaRating() + offsets[index]),
                    Math.max(140, playerPower + 35 * index),
                    "p1-arena-" + ids[index],
                    45L + 15L * index,
                    2L + index
            ));
        }
        return new ArenaBoardResponse(state.getArenaRating(), result);
    }
}
