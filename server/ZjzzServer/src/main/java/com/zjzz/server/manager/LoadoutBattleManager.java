package com.zjzz.server.manager;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.BattleStartRequest;
import com.zjzz.server.model.BattleStartResponse;
import com.zjzz.server.repository.BattleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class LoadoutBattleManager {

    private static final String RULES_VERSION = "loadout-2slot-v1";

    private final LoadoutManager loadouts;
    private final LoadoutCatalogManager catalog;
    private final BattleRepository battles;
    private final ObjectMapper objectMapper;
    private final SecureRandom random = new SecureRandom();
    private final long settlementWindowSeconds;

    public LoadoutBattleManager(
            LoadoutManager loadouts,
            LoadoutCatalogManager catalog,
            BattleRepository battles,
            ObjectMapper objectMapper,
            @Value("${app.battle.settlement-window-seconds}") long settlementWindowSeconds
    ) {
        if (settlementWindowSeconds <= 0) {
            throw new IllegalStateException("战斗结算有效期必须大于 0");
        }
        this.loadouts = loadouts;
        this.catalog = catalog;
        this.battles = battles;
        this.objectMapper = objectMapper;
        this.settlementWindowSeconds = settlementWindowSeconds;
    }

    @Transactional
    public BattleStartResponse start(
            long playerId,
            BattleStartRequest request
    ) {
        if (request == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LOADOUT_BATTLE_REQUEST_INVALID",
                    "开战请求不能为空"
            );
        }
        loadouts.requireConfigVersion(request.getConfigVersion());
        String stageId = request.getStageId() == null
                ? ""
                : request.getStageId().trim();
        if (stageId.isEmpty() || stageId.length() > 64) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "STAGE_ID_INVALID",
                    "关卡 ID 不能为空"
            );
        }
        LoadoutManager.LoadoutBattleContext context =
                loadouts.loadForBattle(playerId);
        long blueprintId = context.getBlueprint().getId();
        if (request.getBlueprintId() != blueprintId) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "LOADOUT_BLUEPRINT_CHANGED",
                    "开战蓝图已被替换，请刷新机库状态"
            );
        }
        String battleId = UUID.randomUUID().toString();
        long seed = random.nextLong() & Long.MAX_VALUE;
        Instant now = Instant.now();
        battles.create(
                battleId,
                playerId,
                stageId,
                seed,
                catalog.catalog().getVersion(),
                RULES_VERSION,
                snapshot(context, stageId),
                now
        );
        return new BattleStartResponse(
                battleId,
                seed,
                catalog.catalog().getVersion(),
                RULES_VERSION,
                now.plusSeconds(settlementWindowSeconds)
        );
    }

    private String snapshot(
            LoadoutManager.LoadoutBattleContext context,
            String stageId
    ) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("blueprintId", context.getBlueprint().getId());
        snapshot.put("name", context.getBlueprint().getName());
        snapshot.put("stageId", stageId);
        snapshot.put("selection", context.getBlueprint().getSelection());
        snapshot.put("growth", context.getGrowth());
        snapshot.put("stats", context.getStats());
        snapshot.put(
                "milestones",
                context.getStats().getMilestones()
        );
        snapshot.put("configVersion", catalog.catalog().getVersion());
        snapshot.put("rulesVersion", RULES_VERSION);
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("无法保存两槽位战斗快照", error);
        }
    }
}
