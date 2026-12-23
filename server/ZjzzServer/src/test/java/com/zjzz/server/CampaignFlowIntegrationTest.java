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

import java.sql.Timestamp;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CampaignFlowIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PlayerRepository players;

    @Test
    void fuelRatingRewardsAndQuestsAreSeparateAndIdempotent()
            throws Exception {
        String token = login("campaign-flow");
        JsonNode state = getPlayerState(token);
        long playerId = state.get("id").asLong();
        long blueprintId = state.get("blueprint").get("id").asLong();

        mvc.perform(get("/api/v1/catalog/campaign"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value("campaign-v1"))
                .andExpect(jsonPath("$.stages.length()").value(3))
                .andExpect(jsonPath("$.quests.length()").value(4));

        mvc.perform(get("/api/v1/campaign/overview")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.catalog.version")
                        .value("campaign-v1"))
                .andExpect(jsonPath("$.data.fuel.fuel").value(80))
                .andExpect(jsonPath("$.data.fuel.cap").value(80))
                .andExpect(jsonPath("$.data.stages.length()").value(3))
                .andExpect(jsonPath("$.data.stages[0].modes[0].unlocked")
                        .value(true))
                .andExpect(jsonPath("$.data.stages[0].modes[1].unlocked")
                        .value(false))
                .andExpect(jsonPath("$.data.stages[0].modes[1].lockReason")
                        .value("先普通通关本章节"))
                .andExpect(jsonPath("$.data.quests[0].status")
                        .value("ACTIVE"))
                .andExpect(jsonPath("$.data.quests[1].status")
                        .value("LOCKED"));

        mvc.perform(post("/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-02-wasteland-relay")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "NORMAL")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CAMPAIGN_STAGE_LOCKED"));

        MvcResult start = mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-01-highway-checkpoint"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "NORMAL")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stageId")
                        .value("chapter-1-01-highway-checkpoint"))
                .andExpect(jsonPath("$.data.battleStageId")
                        .value("p0-01-highway-checkpoint"))
                .andExpect(jsonPath("$.data.mode").value("NORMAL"))
                .andExpect(jsonPath("$.data.fuelCost").value(10))
                .andExpect(jsonPath("$.data.fuelRemaining").value(70))
                .andExpect(jsonPath("$.data.rulesVersion")
                        .value("campaign-v1"))
                .andReturn();
        String battleId = read(start).get("battleId").asText();

        String settleBody = "{\"result\":\"VICTORY\","
                + "\"durationMs\":100000,\"waveReached\":3,"
                + "\"bossDefeated\":true,\"hpRatio\":0.9,"
                + "\"optionalObjectivesCompleted\":1,"
                + "\"optionalObjectivesTotal\":2,"
                + "\"protectedTargetsLost\":0}";
        mvc.perform(post("/api/v1/campaign/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settleBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.result").value("VICTORY"))
                .andExpect(jsonPath("$.data.rating").value("PERFECT"))
                .andExpect(jsonPath("$.data.repeatReward.metal").value(40))
                .andExpect(jsonPath(
                        "$.data.newlyAvailableRatingRewards.length()"
                ).value(3))
                .andExpect(jsonPath("$.data.completedQuestIds.length()")
                        .value(1))
                .andExpect(jsonPath("$.data.completedQuestIds[0]")
                        .value("quest-chapter1-01"));

        mvc.perform(post(
                        "/api/v1/campaign/quests/{questId}/accept",
                        "quest-investigation-01"
                ).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.steps[0].status")
                        .value("COMPLETED"));

        PlayerRepository.WalletSnapshot afterSettle =
                players.loadWallet(playerId);
        assertEquals(720, afterSettle.getMetal());
        assertEquals(21, afterSettle.getCrystal());
        assertEquals(
                32,
                quantity(playerId, "calibration_chip")
        );

        mvc.perform(post("/api/v1/campaign/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settleBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value("PERFECT"))
                .andExpect(jsonPath("$.data.repeatReward.metal").value(40))
                .andExpect(jsonPath("$.data.completedQuestIds.length()")
                        .value(1));
        assertEquals(
                720,
                players.loadWallet(playerId).getMetal(),
                "重复结算不能再次发放重复或任务奖励"
        );

        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/modes/{mode}/ratings/{rating}/claim",
                        "chapter-1-01-highway-checkpoint",
                        "NORMAL",
                        "CLEAR"
                ).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alreadyClaimed").value(false))
                .andExpect(jsonPath("$.data.reward.metal").value(60))
                .andExpect(jsonPath(
                        "$.data.reward.items.calibration_chip"
                ).value(1));
        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/modes/{mode}/ratings/{rating}/claim",
                        "chapter-1-01-highway-checkpoint",
                        "NORMAL",
                        "CLEAR"
                ).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alreadyClaimed").value(true))
                .andExpect(jsonPath("$.data.reward.metal").value(60));
        assertEquals(
                780,
                players.loadWallet(playerId).getMetal(),
                "同一评价奖励只能领取一次"
        );

        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/modes/{mode}/ratings/{rating}/claim",
                        "chapter-1-01-highway-checkpoint",
                        "NORMAL",
                        "EXCELLENT"
                ).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reward.metal").value(100));
        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/modes/{mode}/ratings/{rating}/claim",
                        "chapter-1-01-highway-checkpoint",
                        "NORMAL",
                        "PERFECT"
                ).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reward.metal").value(140));

        MvcResult eliteStart = mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-01-highway-checkpoint"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "ELITE")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fuelCost").value(15))
                .andExpect(jsonPath("$.data.fuelRemaining").value(55))
                .andReturn();
        String eliteBattleId = read(eliteStart).get("battleId").asText();
        mvc.perform(post(
                        "/api/v1/campaign/battles/{id}/settle",
                        eliteBattleId
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"DEFEAT\","
                                + "\"durationMs\":90000,\"waveReached\":1,"
                                + "\"bossDefeated\":false,\"hpRatio\":0.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").doesNotExist())
                .andExpect(jsonPath("$.data.repeatReward.metal").value(0));

        mvc.perform(get("/api/v1/campaign/overview")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stages[0].modes[0].bestRating")
                        .value("PERFECT"))
                .andExpect(jsonPath(
                        "$.data.stages[0].modes[0].ratingRewardStates.CLEAR"
                ).value("CLAIMED"))
                .andExpect(jsonPath(
                        "$.data.stages[0].modes[0].ratingRewardStates.PERFECT"
                ).value("CLAIMED"))
                .andExpect(jsonPath("$.data.stages[0].modes[1].unlocked")
                        .value(true))
                .andExpect(jsonPath("$.data.stages[0].modes[1].attempts")
                        .value(1))
                .andExpect(jsonPath("$.data.stages[1].modes[0].unlocked")
                        .value(true))
                .andExpect(jsonPath("$.data.quests[1].status")
                        .value("ACTIVE"))
                .andExpect(jsonPath("$.data.quests[1].steps[1].status")
                        .value("COMPLETED"));

        jdbc.update(
                "UPDATE player_campaign_fuel SET fuel = 0, "
                        + "recovery_anchor_at = CURRENT_TIMESTAMP(3) "
                        + "WHERE player_id = ?",
                playerId
        );
        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-01-highway-checkpoint"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "NORMAL")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CAMPAIGN_FUEL_INSUFFICIENT"));

        jdbc.update(
                "UPDATE player_campaign_fuel SET fuel = 0, "
                        + "recovery_anchor_at = ? WHERE player_id = ?",
                Timestamp.from(Instant.now().minusSeconds(7200)),
                playerId
        );
        mvc.perform(get("/api/v1/campaign/overview")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fuel.fuel").value(12));
        mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-01-highway-checkpoint"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "NORMAL")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fuelRemaining").value(2));

        Integer repeatClaims = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_campaign_reward_claim "
                        + "WHERE player_id = ? AND reward_type = 'REPEAT'",
                Integer.class,
                playerId
        );
        Integer ratingClaims = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_campaign_reward_claim "
                        + "WHERE player_id = ? AND reward_type = 'RATING'",
                Integer.class,
                playerId
        );
        Integer questClaims = jdbc.queryForObject(
                "SELECT COUNT(*) FROM player_campaign_reward_claim "
                        + "WHERE player_id = ? AND reward_type = 'QUEST'",
                Integer.class,
                playerId
        );
        assertEquals(1, repeatClaims);
        assertEquals(3, ratingClaims);
        assertEquals(2, questClaims);
    }

    @Test
    void campaignBattleCannotBeSettledThroughLegacyEndpoint()
            throws Exception {
        String token = login("campaign-legacy-bridge");
        JsonNode state = getPlayerState(token);
        long blueprintId = state.get("blueprint").get("id").asLong();
        MvcResult start = mvc.perform(post(
                        "/api/v1/campaign/stages/{stageId}/battles",
                        "chapter-1-01-highway-checkpoint"
                )
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(startBody(blueprintId, "NORMAL")))
                .andExpect(status().isOk())
                .andReturn();
        String battleId = read(start).get("battleId").asText();

        mvc.perform(post("/api/v1/battles/{id}/settle", battleId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"VICTORY\","
                                + "\"durationMs\":100000,\"waveReached\":3,"
                                + "\"bossDefeated\":true}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CAMPAIGN_BATTLE_ENDPOINT_REQUIRED"));
        assertFalse(
                jdbc.queryForObject(
                        "SELECT COUNT(*) FROM player_campaign_reward_claim "
                                + "WHERE reward_key LIKE 'REPEAT:%' "
                                + "AND player_id = ("
                                + "SELECT player_id FROM battle_session "
                                + "WHERE id = ?)",
                        Integer.class,
                        battleId
                ) > 0
        );
    }

    private String startBody(long blueprintId, String mode) {
        return "{\"blueprintId\":" + blueprintId + ","
                + "\"configVersion\":\"p0.3\","
                + "\"campaignVersion\":\"campaign-v1\","
                + "\"mode\":\"" + mode + "\"}";
    }

    private String login(String playerKey) throws Exception {
        MvcResult result = mvc.perform(post("/api/v1/auth/dev")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"playerKey\":\"" + playerKey
                                + "\",\"nickname\":\"战役测试\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return read(result).get("accessToken").asText();
    }

    private JsonNode getPlayerState(String token) throws Exception {
        MvcResult result = mvc.perform(get("/api/v1/loadout/state")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return read(result);
    }

    private JsonNode read(MvcResult result) throws Exception {
        return objectMapper.readTree(
                result.getResponse().getContentAsString()
        ).get("data");
    }

    private int quantity(long playerId, String itemId) {
        Integer value = jdbc.queryForObject(
                "SELECT quantity FROM player_item_inventory "
                        + "WHERE player_id = ? AND item_id = ?",
                Integer.class,
                playerId,
                itemId
        );
        return value == null ? 0 : value;
    }
}
