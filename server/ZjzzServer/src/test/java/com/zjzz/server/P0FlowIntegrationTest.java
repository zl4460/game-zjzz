package com.zjzz.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zjzz.server.repository.PlayerRepository;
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
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class P0FlowIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PlayerRepository players;

    @Test
    void saveBlueprintStartBattleAndSettleIdempotently() throws Exception {
        String token = login("flow-a");

        MvcResult stateResult = mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blueprint.version").value(0))
                .andReturn();
        JsonNode state = objectMapper.readTree(
                stateResult.getResponse().getContentAsString()
        ).get("data");
        long playerId = state.get("id").asLong();
        long blueprintId = state.get("blueprint").get("id").asLong();

        String saveBody = "{\"name\":\"轻量突击\",\"configVersion\":\"p0.1\","
                + "\"selection\":{\"core\":\"core-r1\",\"upper\":\"upper-light\","
                + "\"lower\":\"lower-track\",\"primaryWeapon\":\"weapon-mg\","
                + "\"secondaryWeapon\":null,\"aux\":\"aux-repair\"}}";
        mvc.perform(put("/api/v1/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1))
                .andExpect(jsonPath("$.data.name").value("轻量突击"));

        mvc.perform(put("/api/v1/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BLUEPRINT_VERSION_CONFLICT"));

        MvcResult battleResult = mvc.perform(post("/api/v1/battles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"p0-stage-01\","
                                + "\"blueprintId\":" + blueprintId + ","
                                + "\"configVersion\":\"p0.1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rulesVersion").value("p0-rules-2"))
                .andReturn();
        String battleId = objectMapper.readTree(
                battleResult.getResponse().getContentAsString()
        ).get("data").get("battleId").asText();
        String battleSnapshot = jdbc.queryForObject(
                "SELECT blueprint_snapshot_json FROM battle_session "
                        + "WHERE id = ?",
                String.class,
                battleId
        );
        assertTrue(
                battleSnapshot.contains("\"slotMilestones\""),
                "开战快照必须记录服务端权威槽位里程碑"
        );

        String settleBody = "{\"result\":\"VICTORY\",\"durationMs\":74000,"
                + "\"waveReached\":3,\"bossDefeated\":true,"
                + "\"clientDigest\":\"sha256:test\"}";
        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settleBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rewards.metal").value(100))
                .andExpect(jsonPath("$.data.rewards.crystal").value(10))
                .andExpect(jsonPath("$.data.rewards.calibrationChips").value(1));
        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settleBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rewards.metal").value(100))
                .andExpect(jsonPath("$.data.rewards.calibrationChips").value(1));

        PlayerRepository.WalletSnapshot wallet = players.loadWallet(playerId);
        assertEquals(700, wallet.getMetal());
        assertEquals(30, wallet.getCrystal());
        Integer ledgerCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM resource_ledger "
                        + "WHERE player_id = ? AND ref_id = ?",
                Integer.class,
                playerId,
                battleId
        );
        assertEquals(3, ledgerCount);
        Integer calibrationChips = jdbc.queryForObject(
                "SELECT quantity FROM player_item_inventory "
                        + "WHERE player_id = ? AND item_id = 'calibration_chip'",
                Integer.class,
                playerId
        );
        assertEquals(31, calibrationChips);
    }

    @Test
    void anotherPlayerCannotSettleOwnedBattle() throws Exception {
        String ownerToken = login("owner");
        String intruderToken = login("intruder");
        JsonNode ownerState = getState(ownerToken);
        long blueprintId = ownerState.get("blueprint").get("id").asLong();

        MvcResult battleResult = mvc.perform(post("/api/v1/battles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"p0-stage-01\","
                                + "\"blueprintId\":" + blueprintId + ","
                                + "\"configVersion\":\"p0.1\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String battleId = objectMapper.readTree(
                battleResult.getResponse().getContentAsString()
        ).get("data").get("battleId").asText();

        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + intruderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"VICTORY\",\"durationMs\":1,"
                                + "\"waveReached\":3,\"bossDefeated\":true}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("BATTLE_NOT_FOUND"));
    }

    @Test
    void protectedEndpointReturnsStableAuthError() throws Exception {
        mvc.perform(get("/api/v1/player/state"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTH_REQUIRED"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void cocosPreviewCanRunCorsPreflight() throws Exception {
        mvc.perform(options("/api/v1/player/state")
                        .header("Origin", "http://127.0.0.1:7456")
                        .header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(
                        "Access-Control-Allow-Origin",
                        "http://127.0.0.1:7456"
                ))
                .andExpect(header().string(
                        "Access-Control-Allow-Headers",
                        org.hamcrest.Matchers.containsString("Authorization")
                ));
    }

    @Test
    void materialCatalogContainsTheCompleteHangarDataset() throws Exception {
        mvc.perform(get("/api/v1/catalog/parts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parts.length()").value(26))
                .andExpect(jsonPath("$.parts[0].quality").value("STANDARD"))
                .andExpect(jsonPath("$.parts[0].tier").value("I"));

        mvc.perform(get("/api/v1/catalog/items"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value("p0.1"))
                .andExpect(jsonPath("$.items.length()").value(44))
                .andExpect(jsonPath("$.items[0].icon")
                        .value("calibration_chip"));

        mvc.perform(get("/api/v1/catalog/battle-rewards"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value("p0.4"))
                .andExpect(jsonPath("$.data.rules[1].prefix")
                        .value("p0-01-highway-checkpoint"))
                .andExpect(jsonPath("$.data.rules[1].milestones[0].label")
                        .value("首通：改良芯片×6"))
                .andExpect(jsonPath("$.data.rules[4].prefix").value("p1-"))
                .andExpect(jsonPath("$.data.rules[4].victory.metal").value(80))
                .andExpect(jsonPath("$.data.rules[4].victory.crystal").value(5))
                .andExpect(jsonPath("$.data.rules[4].victory.calibrationChips")
                        .value(1));
    }

    @Test
    void saveRejectsStructuralMismatchThatBypassesClientValidation()
            throws Exception {
        String token = login("structure-bypass");
        JsonNode state = getState(token);
        long blueprintId = state.get("blueprint").get("id").asLong();
        String body = "{\"name\":\"非法指挥组合\",\"configVersion\":\"p0.1\","
                + "\"selection\":{\"core\":\"core-r2\","
                + "\"upper\":\"upper-command\","
                + "\"lower\":\"lower-track\","
                + "\"primaryWeapon\":\"weapon-mg\","
                + "\"secondaryWeapon\":null,\"aux\":null}}";

        mvc.perform(put("/api/v1/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("BLUEPRINT_INVALID"))
                .andExpect(jsonPath("$.details.errors[0]")
                        .value(org.hamcrest.Matchers.containsString("waist-ring")));
    }

    private String login(String playerKey) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/dev")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerKey\":\"" + playerKey
                                + "\",\"nickname\":\"测试机师\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data")
                .get("accessToken")
                .asText();
    }

    private JsonNode getState(String token) throws Exception {
        MvcResult result = mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data");
    }
}
