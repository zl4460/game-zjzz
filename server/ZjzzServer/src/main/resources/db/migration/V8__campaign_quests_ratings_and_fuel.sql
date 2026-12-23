CREATE TABLE player_campaign_fuel (
    player_id BIGINT NOT NULL,
    fuel INT NOT NULL,
    recovery_anchor_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id),
    CONSTRAINT fk_campaign_fuel_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_fuel_non_negative
        CHECK (fuel >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_campaign_stage_progress (
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    completions INT NOT NULL DEFAULT 0,
    best_rating VARCHAR(16) NULL,
    best_duration_ms BIGINT NULL,
    last_result VARCHAR(16) NULL,
    last_rating VARCHAR(16) NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, stage_id, mode),
    CONSTRAINT fk_campaign_stage_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_stage_mode
        CHECK (mode IN ('NORMAL', 'ELITE')),
    CONSTRAINT chk_campaign_stage_counts
        CHECK (attempts >= 0 AND completions >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_campaign_reward_claim (
    player_id BIGINT NOT NULL,
    reward_key VARCHAR(191) NOT NULL,
    reward_type VARCHAR(24) NOT NULL,
    stage_id VARCHAR(64) NULL,
    mode VARCHAR(16) NULL,
    rating VARCHAR(16) NULL,
    reward_json JSON NOT NULL,
    claimed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, reward_key),
    CONSTRAINT fk_campaign_claim_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_claim_type
        CHECK (reward_type IN ('REPEAT', 'RATING', 'QUEST'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_campaign_quest_state (
    player_id BIGINT NOT NULL,
    quest_id VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    accepted_at DATETIME(3) NULL,
    completed_at DATETIME(3) NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, quest_id),
    CONSTRAINT fk_campaign_quest_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_quest_status
        CHECK (status IN ('AVAILABLE', 'ACTIVE', 'COMPLETED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_campaign_quest_step_state (
    player_id BIGINT NOT NULL,
    quest_id VARCHAR(64) NOT NULL,
    step_id VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    completed_at DATETIME(3) NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, quest_id, step_id),
    CONSTRAINT fk_campaign_quest_step_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_quest_step_status
        CHECK (status IN ('ACTIVE', 'COMPLETED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE campaign_battle_session (
    battle_id VARCHAR(36) NOT NULL,
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    battle_stage_id VARCHAR(64) NOT NULL,
    rating_rule_version VARCHAR(64) NOT NULL,
    fuel_cost INT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (battle_id),
    CONSTRAINT fk_campaign_battle_session
        FOREIGN KEY (battle_id) REFERENCES battle_session (id),
    CONSTRAINT fk_campaign_battle_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_battle_mode
        CHECK (mode IN ('NORMAL', 'ELITE')),
    CONSTRAINT chk_campaign_battle_fuel
        CHECK (fuel_cost > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
