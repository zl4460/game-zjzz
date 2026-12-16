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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PartGrowthFlowIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void upgradeSocketAndSaveBlueprintUseAuthoritativeGrowth() throws Exception {
        String token = login("growth-flow");
        JsonNode state = getState(token);
        long playerId = state.get("id").asLong();
        long blueprintId = state.get("blueprint").get("id").asLong();

        mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(600))
                .andExpect(jsonPath("$.data.wallet.crystal").value(20))
                .andExpect(jsonPath("$.data.inventory.length()").value(26))
                .andExpect(jsonPath("$.data.itemInventory.calibration_chip")
                        .value(30))
                .andExpect(jsonPath("$.data.itemInventory.length()").value(32))
                .andExpect(jsonPath("$.data.partLevels['core-r2']").value(1))
                .andExpect(jsonPath("$.data.blueprint.partLevels['core-r2']")
                        .value(1));
        jdbc.update(
                "UPDATE player_wallet SET metal = 1000, crystal = 100 "
                        + "WHERE player_id = ?",
                playerId
        );

        mvc.perform(post("/api/v1/parts/core-r2/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(960))
                .andExpect(jsonPath("$.data.itemInventory.calibration_chip")
                        .value(29))
                .andExpect(jsonPath("$.data.partLevels['core-r2']").value(2));

        mvc.perform(put("/api/v1/parts/core-r2/sockets/0")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-energy-common\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SOCKET_LOCKED"));

        mvc.perform(post("/api/v1/parts/core-r2/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(870))
                .andExpect(jsonPath("$.data.itemInventory.calibration_chip")
                        .value(27))
                .andExpect(jsonPath("$.data.partLevels['core-r2']").value(3));

        mvc.perform(put("/api/v1/parts/core-r2/sockets/0")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-energy-common\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemInventory['chip-energy-common']")
                        .value(2))
                .andExpect(jsonPath("$.data.partSockets['core-r2']['0']")
                        .value("chip-energy-common"));

        mvc.perform(put("/api/v1/parts/core-r2/sockets/0")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"chipId\":\"chip-firepower-common\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("CHIP_TYPE_MISMATCH"));

        mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.blueprint.stats.energyCapacity")
                        .value(80))
                .andExpect(jsonPath("$.data.blueprint.partLevels['core-r2']")
                        .value(3))
                .andExpect(jsonPath("$.data.blueprint.partSockets['core-r2']['0']")
                        .value("chip-energy-common"));

        String saveBody = "{\"name\":\"成长蓝图\",\"configVersion\":\"p0.1\","
                + "\"selection\":{\"core\":\"core-r2\",\"upper\":\"upper-heavy\","
                + "\"lower\":\"lower-track\",\"primaryWeapon\":\"weapon-cannon\","
                + "\"secondaryWeapon\":\"weapon-missile\","
                + "\"aux\":\"aux-repair\"}}";
        mvc.perform(put("/api/v1/blueprints/{id}", blueprintId)
                        .header("Authorization", "Bearer " + token)
                        .header("If-Match", "0")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saveBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stats.energyCapacity").value(80))
                .andExpect(jsonPath("$.data.partLevels['core-r2']").value(3))
                .andExpect(jsonPath("$.data.partSockets['core-r2']['0']")
                        .value("chip-energy-common"));

        mvc.perform(delete("/api/v1/parts/core-r2/sockets/0")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemInventory['chip-energy-common']")
                        .value(3))
                .andExpect(jsonPath("$.data.partSockets['core-r2']")
                        .doesNotExist());

        jdbc.update(
                "UPDATE player_wallet SET metal = 0, crystal = 0 "
                        + "WHERE player_id = ?",
                playerId
        );
        mvc.perform(post("/api/v1/parts/upper-heavy/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESOURCE_INSUFFICIENT"));

        jdbc.update(
                "UPDATE player_part_upgrade SET level = 5 "
                        + "WHERE player_id = ? AND part_def_id = 'core-r2'",
                playerId
        );
        mvc.perform(post("/api/v1/parts/core-r2/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PART_LEVEL_MAX"));
    }

    @Test
    void existingPlayerReceivesMissingStarterItemsOnNextLogin() throws Exception {
        String token = login("starter-backfill");
        long playerId = getState(token).get("id").asLong();
        jdbc.update(
                "DELETE FROM player_item_inventory "
                        + "WHERE player_id = ? AND item_id IN (?, ?)",
                playerId,
                "calibration_chip",
                "chip-firepower-rare"
        );

        String refreshedToken = login("starter-backfill");
        mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + refreshedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.itemInventory.calibration_chip")
                        .value(30))
                .andExpect(jsonPath("$.data.itemInventory['chip-firepower-rare']")
                        .value(1))
                .andExpect(jsonPath("$.data.itemInventory.length()").value(32))
                .andExpect(jsonPath("$.data.inventory.length()").value(26));
    }

    private String login(String playerKey) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/dev")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerKey\":\"" + playerKey
                                + "\",\"nickname\":\"成长测试机师\"}"))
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
