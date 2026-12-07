package com.zjzz.server.manager;

import com.zjzz.server.api.ApiException;
import com.zjzz.server.model.AssemblyStats;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.BlueprintResponse;
import com.zjzz.server.model.BlueprintSaveRequest;
import com.zjzz.server.model.BlueprintSelection;
import com.zjzz.server.model.PlayerStateResponse;
import com.zjzz.server.model.WalletResponse;
import com.zjzz.server.repository.BlueprintRepository;
import com.zjzz.server.repository.PlayerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class PlayerStateManager {

    private static final BlueprintSelection DEFAULT_SELECTION = defaultSelection();

    private final PlayerRepository players;
    private final BlueprintRepository blueprints;
    private final CatalogManager catalog;
    private final AssemblyManager assembly;
    private final ProgressManager progress;

    public PlayerStateManager(
            PlayerRepository players,
            BlueprintRepository blueprints,
            CatalogManager catalog,
            AssemblyManager assembly,
            ProgressManager progress
    ) {
        this.players = players;
        this.blueprints = blueprints;
        this.catalog = catalog;
        this.assembly = assembly;
        this.progress = progress;
    }

    @Transactional
    public PlayerStateResponse load(long playerId) {
        PlayerRepository.PlayerRecord player = requirePlayer(playerId);
        ensureDefaultBlueprint(playerId);
        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        BlueprintRepository.StoredBlueprint blueprint = blueprints.findLatest(playerId);
        return new PlayerStateResponse(
                player.getId(),
                player.getNickname(),
                catalog.catalog().getVersion(),
                new WalletResponse(
                        wallet.getMetal(),
                        wallet.getCrystal(),
                        wallet.getVersion()
                ),
                new LinkedHashMap<>(players.loadInventory(playerId)),
                blueprint == null ? null : toResponse(blueprint),
                progress.load(playerId)
        );
    }

    @Transactional
    public BlueprintResponse save(
            long playerId,
            long blueprintId,
            long expectedVersion,
            BlueprintSaveRequest request
    ) {
        requirePlayer(playerId);
        BlueprintRepository.StoredBlueprint existing = blueprints.findById(
                playerId,
                blueprintId
        );
        if (existing == null) {
            throw new ApiException(
                    HttpStatus.NOT_FOUND,
                    "BLUEPRINT_NOT_FOUND",
                    "蓝图不存在或不属于当前玩家"
            );
        }
        requireConfigVersion(request.getConfigVersion());
        String name = request.getName() == null ? "" : request.getName().trim();
        if (name.isEmpty() || name.length() > 64 || request.getSelection() == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "BLUEPRINT_REQUEST_INVALID",
                    "蓝图名称和槽位选择不能为空"
            );
        }
        AssemblyValidationResult validation = assembly.validate(
                request.getSelection(),
                players.loadOwnedPartIds(playerId)
        );
        if (!validation.isValid()) {
            Map<String, Object> details = new LinkedHashMap<>();
            details.put("errors", validation.getErrors());
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "BLUEPRINT_INVALID",
                    "蓝图合法性校验失败",
                    details
            );
        }
        boolean updated = blueprints.update(
                playerId,
                blueprintId,
                expectedVersion,
                name,
                request.getConfigVersion(),
                request.getSelection(),
                validation.getStats()
        );
        if (!updated) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BLUEPRINT_VERSION_CONFLICT",
                    "蓝图已被其他请求更新"
            );
        }
        return toResponse(blueprints.findById(playerId, blueprintId));
    }

    public void requireConfigVersion(String configVersion) {
        if (configVersion != null
                && configVersion.equals(catalog.catalog().getVersion())) {
            return;
        }
        throw new ApiException(
                HttpStatus.CONFLICT,
                "CONFIG_VERSION_MISMATCH",
                "客户端部件配置版本与服务端不一致"
        );
    }

    public PlayerRepository.PlayerRecord requirePlayer(long playerId) {
        PlayerRepository.PlayerRecord player = players.findById(playerId);
        if (player == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "AUTH_TOKEN_INVALID",
                    "玩家不存在"
            );
        }
        return player;
    }

    private void ensureDefaultBlueprint(long playerId) {
        if (blueprints.findLatest(playerId) != null) {
            return;
        }
        AssemblyValidationResult validation = assembly.validate(
                DEFAULT_SELECTION,
                players.loadOwnedPartIds(playerId)
        );
        if (!validation.isValid()) {
            throw new IllegalStateException("默认蓝图不符合当前部件配置");
        }
        blueprints.create(
                playerId,
                "P0 标准主机甲",
                catalog.catalog().getVersion(),
                DEFAULT_SELECTION,
                validation.getStats()
        );
    }

    private BlueprintResponse toResponse(BlueprintRepository.StoredBlueprint blueprint) {
        return new BlueprintResponse(
                blueprint.getId(),
                blueprint.getName(),
                blueprint.getConfigVersion(),
                blueprint.getVersion(),
                blueprint.getSelection(),
                blueprint.getStats(),
                blueprint.getUpdatedAt()
        );
    }

    private static BlueprintSelection defaultSelection() {
        BlueprintSelection selection = new BlueprintSelection();
        selection.setCore("core-r2");
        selection.setUpper("upper-heavy");
        selection.setLower("lower-track");
        selection.setPrimaryWeapon("weapon-cannon");
        selection.setSecondaryWeapon("weapon-missile");
        selection.setAux("aux-repair");
        return selection;
    }
}
