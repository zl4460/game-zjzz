package com.zjzz.server;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class P1FlowIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void economyExplorationArenaAndUpgradeFormOneLoop() throws Exception {
        String token = login("p1-loop");
        JsonNode state = getState(token);
        long blueprintId = state.get("blueprint").get("id").asLong();

        mvc.perform(post("/api/v1/progress/supply")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(630))
                .andExpect(jsonPath("$.data.wallet.crystal").value(21))
                .andExpect(jsonPath("$.data.progress.mainProgress").value(0));

        mvc.perform(post("/api/v1/progress/supply")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SUPPLY_NOT_READY"));

        mvc.perform(get("/api/v1/arena/opponents")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.opponents.length()").value(3))
                .andExpect(jsonPath("$.data.opponents[0].stageId")
                        .value("p1-arena-sentinel"));

        settleStage(token, blueprintId, "p1-arena-sentinel");
        mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(690))
                .andExpect(jsonPath("$.data.wallet.crystal").value(25))
                .andExpect(jsonPath("$.data.progress.hullCondition").value(92))
                .andExpect(jsonPath("$.data.progress.arenaRating").value(1015))
                .andExpect(jsonPath("$.data.progress.mainProgress").value(8));

        mvc.perform(post("/api/v1/progress/repair")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(674))
                .andExpect(jsonPath("$.data.progress.hullCondition").value(100));

        settleStage(token, blueprintId, "p1-01-wasteland-relay");
        settleStage(token, blueprintId, "p1-02-supply-recovery");
        mvc.perform(get("/api/v1/player/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wallet.metal").value(834))
                .andExpect(jsonPath("$.data.wallet.crystal").value(35))
                .andExpect(jsonPath("$.data.progress.hullCondition").value(84))
                .andExpect(jsonPath("$.data.progress.mainProgress").value(58))
                .andExpect(jsonPath("$.data.progress.stages['p1-01-wasteland-relay']"
                        + ".completions").value(1))
                .andExpect(jsonPath("$.data.progress.stages['p1-02-supply-recovery']"
                        + ".completions").value(1));

        mvc.perform(post("/api/v1/progress/upgrade")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.progress.level").value(2))
                .andExpect(jsonPath("$.data.wallet.metal").value(734))
                .andExpect(jsonPath("$.data.wallet.crystal").value(33));
    }

    private void settleStage(
            String token,
            long blueprintId,
            String stageId
    ) throws Exception {
        MvcResult start = mvc.perform(post("/api/v1/battles")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"" + stageId + "\","
                                + "\"blueprintId\":" + blueprintId + ","
                                + "\"configVersion\":\"p0.1\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String battleId = objectMapper.readTree(
                start.getResponse().getContentAsString()
        ).get("data").get("battleId").asText();
        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"VICTORY\",\"durationMs\":68000,"
                                + "\"waveReached\":3,\"bossDefeated\":true,"
                                + "\"clientDigest\":\"sha256:p1\"}"))
                .andExpect(status().isOk());
    }

    private String login(String playerKey) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/dev")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerKey\":\"" + playerKey
                                + "\",\"nickname\":\"P1测试机师\"}"))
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
