package com.zjzz.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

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
                .andExpect(jsonPath("$.data.configVersion").value("p0.2"))
                .andExpect(jsonPath("$.data.wallet.metal").value(600))
                .andExpect(jsonPath("$.data.wallet.crystal").value(20))
                .andExpect(jsonPath("$.data.calibrationChips").value(30))
                .andExpect(jsonPath("$.data.chipInventory.length()").value(6))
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
                + "\"configVersion\":\"p0.2\","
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
                                + "\"configVersion\":\"p0.2\","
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
                .andExpect(jsonPath("$.data.calibrationChips").value(16))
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
                                + "\"configVersion\":\"p0.2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rulesVersion")
                        .value("loadout-2slot-v1"))
                .andExpect(jsonPath("$.data.configVersion").value("p0.2"));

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
                + "\"configVersion\":\"p0.2\","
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
