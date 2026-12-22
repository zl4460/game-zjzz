package com.zjzz.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.repository.ProgressRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LoadoutFlowIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ProgressRepository progress;

    @Test
    void twoSlotLoadoutIsAuthoritativeForGrowthChipsBlueprintsAndBattle()
            throws Exception {
        String token = login("loadout-authority");
        JsonNode state = getState(token);
        long playerId = state.get("id").asLong();
        long blueprintId = state.get("blueprint").get("id").asLong();

        mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.configVersion").value("p0.3"))
                .andExpect(jsonPath("$.data.wallet.metal").value(600))
                .andExpect(jsonPath("$.data.wallet.crystal").value(20))
                .andExpect(jsonPath("$.data.calibrationChips").value(30))
                .andExpect(jsonPath("$.data.chipInventory.length()").value(6))
                .andExpect(jsonPath("$.data.unlockedItemIds.length()").value(2))
                .andExpect(jsonPath("$.data.unlockedItemIds[0]")
                        .value("armor-track-test"))
                .andExpect(jsonPath("$.data.unlockedItemIds[1]")
                        .value("weapon-cannon-test"))
                .andExpect(jsonPath(
                        "$.data.equipmentLockReasons"
                                + "['armor-track-bulwark']"
                ).value("通关 1-3 物资回收解锁"))
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-hp-common']"
                ).value(2))
                .andExpect(jsonPath(
                        "$.data.blueprint.selection.armorId"
                ).value("armor-track-test"))
                .andExpect(jsonPath(
                        "$.data.blueprint.selection.weaponId"
                ).value("weapon-cannon-test"))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.slotLevels.armor"
                ).value(1))
                .andExpect(jsonPath(
                        "$.data.blueprint.stats.armor.maxHp"
                ).value(1000));

        mvc.perform(post("/api/v1/loadout/slots/armor/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(540))
                .andExpect(jsonPath("$.data.calibrationChips").value(29))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.slotLevels.armor"
                ).value(2));

        mvc.perform(put(
                        "/api/v1/loadout/items/armor-track-test/sockets/0"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-armor-hp-common\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LOADOUT_SOCKET_LOCKED"));

        mvc.perform(post("/api/v1/loadout/slots/armor/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(420))
                .andExpect(jsonPath("$.data.calibrationChips").value(27))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.slotLevels.armor"
                ).value(3));

        String saveBody = "{\"name\":\"两槽位权威蓝图\","
                + "\"configVersion\":\"p0.3\","
                + "\"selection\":{\"armorId\":\"armor-track-test\","
                + "\"weaponId\":\"weapon-cannon-test\"}}";
        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blueprint.version").value(1))
                .andExpect(jsonPath("$.data.blueprint.name")
                        .value("两槽位权威蓝图"))
                .andExpect(jsonPath("$.data.blueprint.stats.armor.maxHp")
                        .value(1160));

        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("LOADOUT_BLUEPRINT_VERSION_CONFLICT"));

        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"非法蓝图\","
                                + "\"configVersion\":\"p0.3\","
                                + "\"selection\":{\"armorId\":\"missing-armor\","
                                + "\"weaponId\":\"weapon-cannon-test\"}}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code")
                        .value("LOADOUT_BLUEPRINT_INVALID"));

        mvc.perform(put(
                        "/api/v1/loadout/items/armor-track-test/sockets/0"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-armor-hp-common\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-hp-common']"
                ).value(1))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.itemSockets"
                                + "['armor-track-test'][0]"
                ).value("chip-armor-hp-common"))
                .andExpect(jsonPath("$.data.blueprint.stats.armor.maxHp")
                        .value(1210));

        mvc.perform(put(
                        "/api/v1/loadout/items/armor-track-test/sockets/0"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-weapon-firepower-common\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code")
                        .value("LOADOUT_CHIP_TYPE_MISMATCH"));

        mvc.perform(put(
                        "/api/v1/loadout/items/armor-track-test/sockets/0"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-armor-energy-common\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-hp-common']"
                ).value(2))
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-energy-common']"
                ).value(1))
                .andExpect(jsonPath("$.data.blueprint.stats.armor.maxHp")
                        .value(1160))
                .andExpect(jsonPath(
                        "$.data.blueprint.stats.armor.energyCapacity"
                ).value(112));

        mvc.perform(delete(
                        "/api/v1/loadout/items/armor-track-test/sockets/0"
                )
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-energy-common']"
                ).value(2))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.itemSockets"
                                + "['armor-track-test']"
                ).doesNotExist());

        jdbc.update(
                "UPDATE player_wallet SET metal = 1000, crystal = 50 "
                        + "WHERE player_id = ?",
                playerId
        );
        mvc.perform(post("/api/v1/loadout/slots/armor/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(780))
                .andExpect(jsonPath("$.data.wallet.crystal").value(49))
                .andExpect(jsonPath("$.data.calibrationChips").value(23));
        mvc.perform(post("/api/v1/loadout/slots/armor/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(420))
                .andExpect(jsonPath("$.data.wallet.crystal").value(46))
                .andExpect(jsonPath("$.data.calibrationChips").value(19))
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.slotLevels.armor"
                ).value(5))
                .andExpect(jsonPath(
                        "$.data.blueprint.stats.milestones.armorTier"
                ).value(5));

        mvc.perform(put(
                        "/api/v1/loadout/items/armor-track-test/sockets/1"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-armor-energy-common\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.blueprint.growth.itemSockets"
                                + "['armor-track-test'][1]"
                ).value("chip-armor-energy-common"));

        mvc.perform(post("/api/v1/loadout/battles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"p0-stage-01\","
                                + "\"blueprintId\":" + blueprintId + ","
                                + "\"configVersion\":\"p0.3\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rulesVersion")
                        .value("loadout-2slot-v1"))
                .andExpect(jsonPath("$.data.configVersion").value("p0.3"));

        String battleId = jdbc.queryForObject(
                "SELECT id FROM battle_session "
                        + "WHERE player_id = ? ORDER BY started_at DESC LIMIT 1",
                String.class,
                playerId
        );
        String snapshot = jdbc.queryForObject(
                "SELECT blueprint_snapshot_json FROM battle_session WHERE id = ?",
                String.class,
                battleId
        );
        assertTrue(snapshot.contains("\"armorId\":\"armor-track-test\""));
        assertTrue(snapshot.contains("\"milestones\""));
        assertTrue(snapshot.contains("\"rulesVersion\":\"loadout-2slot-v1\""));
        assertFalse(snapshot.contains("\"slotMilestones\""));
        assertFalse(snapshot.contains("\"primaryWeapon\""));

        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"VICTORY\",\"durationMs\":42000,"
                                + "\"waveReached\":3,\"bossDefeated\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rewards.metal").value(100))
                .andExpect(jsonPath("$.data.rewards.crystal").value(10))
                .andExpect(jsonPath("$.data.rewards.calibrationChips").value(1));
    }

    @Test
    void equipmentUnlockTierTracksChapterProgress() throws Exception {
        String token = login("loadout-unlocks");
        JsonNode initial = getState(token);
        long playerId = initial.get("id").asLong();
        long blueprintId = initial.get("blueprint").get("id").asLong();

        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"越级装备\","
                                + "\"configVersion\":\"p0.3\","
                                + "\"selection\":{\"armorId\":"
                                + "\"armor-track-bulwark\",\"weaponId\":"
                                + "\"weapon-cannon-test\"}}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code")
                        .value("LOADOUT_EQUIPMENT_LOCKED"))
                .andExpect(jsonPath("$.details.itemId")
                        .value("armor-track-bulwark"));

        progress.recordStage(
                playerId,
                "p0-01-highway-checkpoint",
                "VICTORY",
                60_000
        );
        mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unlockedItemIds.length()")
                        .value(6))
                .andExpect(jsonPath(
                        "$.data.equipmentLockReasons"
                                + "['armor-wheel-dart']"
                ).doesNotExist())
                .andExpect(jsonPath(
                        "$.data.equipmentLockReasons"
                                + "['armor-track-bulwark']"
                ).value("通关 1-3 物资回收解锁"));

        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"早期轮式配置\","
                                + "\"configVersion\":\"p0.3\","
                                + "\"selection\":{\"armorId\":"
                                + "\"armor-wheel-dart\",\"weaponId\":"
                                + "\"weapon-autocannon-vulcan\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blueprint.selection.armorId")
                        .value("armor-wheel-dart"))
                .andExpect(jsonPath("$.data.blueprint.version").value(1));

        progress.recordStage(
                playerId,
                "p1-01-wasteland-relay",
                "VICTORY",
                68_000
        );
        progress.recordStage(
                playerId,
                "p1-02-supply-recovery",
                "VICTORY",
                72_000
        );
        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"重装终盘配置\","
                                + "\"configVersion\":\"p0.3\","
                                + "\"selection\":{\"armorId\":"
                                + "\"armor-track-bulwark\",\"weaponId\":"
                                + "\"weapon-energy-breaker\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unlockedItemIds.length()")
                        .value(12))
                .andExpect(jsonPath("$.data.equipmentLockReasons.length()")
                        .value(0))
                .andExpect(jsonPath("$.data.blueprint.selection.weaponId")
                        .value("weapon-energy-breaker"));
    }


    @Test
    void missingStarterChipsAreBackfilledAndBlueprintsArePlayerScoped()
            throws Exception {
        String ownerToken = login("loadout-owner");
        String otherToken = login("loadout-other");
        JsonNode owner = getState(ownerToken);
        long ownerId = owner.get("id").asLong();
        long blueprintId = owner.get("blueprint").get("id").asLong();

        jdbc.update(
                "DELETE FROM player_loadout_chip_inventory "
                        + "WHERE player_id = ? AND chip_id = ?",
                ownerId,
                "chip-weapon-rate-common"
        );
        mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-weapon-rate-common']"
                ).value(2));

        String saveBody = "{\"name\":\"越权蓝图\","
                + "\"configVersion\":\"p0.3\","
                + "\"selection\":{\"armorId\":\"armor-track-test\","
                + "\"weaponId\":\"weapon-cannon-test\"}}";
        mvc.perform(put("/api/v1/loadout/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + otherToken)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code")
                        .value("LOADOUT_BLUEPRINT_NOT_FOUND"));
    }

    @Test
    void chapterChipMilestonesGrantDeterministically() throws Exception {
        String token = login("chip-milestones");
        JsonNode initial = getState(token);
        long blueprintId = initial.get("blueprint").get("id").asLong();

        JsonNode firstClear = settleFreshVictory(
                token,
                blueprintId,
                "p0-01-highway-checkpoint"
        );
        assertEquals(
                1,
                firstClear.at(
                        "/rewards/chipRewards/chip-armor-hp-fine"
                ).asInt()
        );
        assertEquals(
                6,
                firstClear.at("/rewards/chipRewards").size()
        );
        assertEquals(
                0,
                settleFreshVictory(
                        token,
                        blueprintId,
                        "p0-01-highway-checkpoint"
                ).at("/rewards/chipRewards").size()
        );
        assertEquals(
                1,
                settleFreshVictory(
                        token,
                        blueprintId,
                        "p1-01-wasteland-relay"
                ).at("/rewards/chipRewards/chip-weapon-rate-rare").asInt()
        );

        assertEquals(
                1,
                settleFreshVictory(
                        token,
                        blueprintId,
                        "p1-02-supply-recovery"
                ).at("/rewards/chipRewards/chip-armor-energy-advanced").asInt()
        );
        for (int completion = 2; completion <= 4; completion += 1) {
            assertEquals(
                    0,
                    settleFreshVictory(
                            token,
                            blueprintId,
                            "p1-02-supply-recovery"
                    ).at("/rewards/chipRewards").size()
            );
        }
        assertEquals(
                1,
                settleFreshVictory(
                        token,
                        blueprintId,
                        "p1-02-supply-recovery"
                ).at("/rewards/chipRewards/chip-weapon-penetration-prototype")
                        .asInt()
        );

        mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-hp-fine']"
                ).value(1))
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-weapon-rate-rare']"
                ).value(1))
                .andExpect(jsonPath(
                        "$.data.chipInventory['chip-armor-energy-advanced']"
                ).value(1))
                .andExpect(jsonPath(
                        "$.data.chipInventory"
                                + "['chip-weapon-penetration-prototype']"
                ).value(1));
    }

    private JsonNode settleFreshVictory(
            String token,
            long blueprintId,
            String stageId
    ) throws Exception {
        MvcResult started = mvc.perform(post("/api/v1/loadout/battles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"" + stageId + "\","
                                + "\"blueprintId\":" + blueprintId + ","
                                + "\"configVersion\":\"p0.3\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String battleId = objectMapper.readTree(
                started.getResponse().getContentAsString()
        ).at("/data/battleId").asText();
        MvcResult settled = mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"VICTORY\",\"durationMs\":60000,"
                                + "\"waveReached\":3,\"bossDefeated\":true}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(
                settled.getResponse().getContentAsString()
        ).get("data");
    }

    private String login(String playerKey) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/dev")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerKey\":\"" + playerKey
                                + "\",\"nickname\":\"两槽位测试机师\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data")
                .get("accessToken")
                .asText();
    }

    private JsonNode getState(String token) throws Exception {
        MvcResult result = mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data");
    }
}
