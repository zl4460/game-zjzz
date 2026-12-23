DROP TABLE IF EXISTS campaign_battle_session;
DROP TABLE IF EXISTS player_campaign_reward_claim;
DROP TABLE IF EXISTS player_campaign_quest_step_state;
DROP TABLE IF EXISTS player_campaign_quest_state;
DROP TABLE IF EXISTS player_campaign_stage_progress;
DROP TABLE IF EXISTS player_campaign_fuel;
DROP TABLE IF EXISTS resource_ledger;
DROP TABLE IF EXISTS battle_session;
DROP TABLE IF EXISTS player_stage_progress;
DROP TABLE IF EXISTS player_progress;
DROP TABLE IF EXISTS player_loadout_chip_inventory;
DROP TABLE IF EXISTS player_loadout_sockets;
DROP TABLE IF EXISTS player_loadout_slot_upgrade;
DROP TABLE IF EXISTS player_loadout_blueprint;
DROP TABLE IF EXISTS player_part_sockets;
DROP TABLE IF EXISTS player_part_upgrade;
DROP TABLE IF EXISTS player_hangar_slot_upgrade;
DROP TABLE IF EXISTS player_item_inventory;
DROP TABLE IF EXISTS mech_blueprint;
DROP TABLE IF EXISTS player_part_inventory;
DROP TABLE IF EXISTS player_wallet;
DROP TABLE IF EXISTS player;

CREATE TABLE player (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    openid VARCHAR(64) NOT NULL UNIQUE,
    unionid VARCHAR(64),
    nickname VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE player_wallet (
    player_id BIGINT NOT NULL PRIMARY KEY,
    metal BIGINT NOT NULL DEFAULT 0,
    crystal BIGINT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wallet_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_part_inventory (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, part_def_id),
    CONSTRAINT fk_inventory_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_item_inventory (
    player_id BIGINT NOT NULL,
    item_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, item_id),
    CONSTRAINT fk_item_inventory_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_part_upgrade (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, part_def_id),
    CONSTRAINT fk_part_upgrade_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_hangar_slot_upgrade (
    player_id BIGINT NOT NULL,
    slot_key VARCHAR(32) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, slot_key),
    CONSTRAINT fk_slot_upgrade_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_loadout_blueprint (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    player_id BIGINT NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    blueprint_json VARCHAR(4000) NOT NULL,
    computed_json VARCHAR(4000) NOT NULL,
    config_version VARCHAR(32) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_loadout_blueprint_player
        FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_loadout_slot_upgrade (
    player_id BIGINT NOT NULL,
    slot_key VARCHAR(16) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, slot_key),
    CONSTRAINT fk_loadout_upgrade_player
        FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_loadout_sockets (
    player_id BIGINT NOT NULL,
    item_id VARCHAR(64) NOT NULL,
    socket_index INT NOT NULL,
    chip_id VARCHAR(64) NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, item_id, socket_index),
    CONSTRAINT fk_loadout_socket_player
        FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_loadout_chip_inventory (
    player_id BIGINT NOT NULL,
    chip_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, chip_id),
    CONSTRAINT fk_loadout_chip_inventory_player
        FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_part_sockets (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    socket_index INT NOT NULL,
    chip_item_id VARCHAR(64) NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, part_def_id, socket_index),
    CONSTRAINT fk_part_socket_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE mech_blueprint (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    player_id BIGINT NOT NULL,
    name VARCHAR(64) NOT NULL,
    blueprint_json VARCHAR(4000) NOT NULL,
    computed_json VARCHAR(4000) NOT NULL,
    growth_json VARCHAR(4000),
    config_version VARCHAR(32) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_blueprint_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE battle_session (
    id VARCHAR(36) NOT NULL PRIMARY KEY,
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    seed BIGINT NOT NULL,
    config_version VARCHAR(32) NOT NULL,
    rules_version VARCHAR(32) NOT NULL,
    blueprint_snapshot_json VARCHAR(4000) NOT NULL,
    status VARCHAR(16) NOT NULL,
    result_json VARCHAR(4000),
    started_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    settled_at TIMESTAMP(3),
    CONSTRAINT fk_battle_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE resource_ledger (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    player_id BIGINT NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    delta BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    reason VARCHAR(64) NOT NULL,
    ref_type VARCHAR(32) NOT NULL,
    ref_id VARCHAR(64) NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ledger_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT uk_ledger_reference UNIQUE (
        player_id,
        resource_type,
        reason,
        ref_type,
        ref_id
    )
);

CREATE TABLE player_progress (
    player_id BIGINT NOT NULL PRIMARY KEY,
    commander_level INT NOT NULL DEFAULT 1,
    xp INT NOT NULL DEFAULT 0,
    hull_condition INT NOT NULL DEFAULT 100,
    main_progress INT NOT NULL DEFAULT 0,
    arena_rating INT NOT NULL DEFAULT 1000,
    supply_ready_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_progress_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_stage_progress (
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    attempts INT NOT NULL DEFAULT 1,
    completions INT NOT NULL DEFAULT 0,
    best_duration_ms BIGINT,
    last_result VARCHAR(16) NOT NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, stage_id),
    CONSTRAINT fk_stage_progress_player FOREIGN KEY (player_id) REFERENCES player (id)
);

CREATE TABLE player_campaign_fuel (
    player_id BIGINT NOT NULL PRIMARY KEY,
    fuel INT NOT NULL,
    recovery_anchor_at TIMESTAMP(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_campaign_fuel_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_fuel_non_negative CHECK (fuel >= 0)
);

CREATE TABLE player_campaign_stage_progress (
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    completions INT NOT NULL DEFAULT 0,
    best_rating VARCHAR(16),
    best_duration_ms BIGINT,
    last_result VARCHAR(16),
    last_rating VARCHAR(16),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, stage_id, mode),
    CONSTRAINT fk_campaign_stage_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_stage_mode
        CHECK (mode IN ('NORMAL', 'ELITE')),
    CONSTRAINT chk_campaign_stage_counts
        CHECK (attempts >= 0 AND completions >= 0)
);

CREATE TABLE player_campaign_reward_claim (
    player_id BIGINT NOT NULL,
    reward_key VARCHAR(191) NOT NULL,
    reward_type VARCHAR(24) NOT NULL,
    stage_id VARCHAR(64),
    mode VARCHAR(16),
    rating VARCHAR(16),
    reward_json VARCHAR(8000) NOT NULL,
    claimed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, reward_key),
    CONSTRAINT fk_campaign_claim_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_claim_type
        CHECK (reward_type IN ('REPEAT', 'RATING', 'QUEST'))
);

CREATE TABLE player_campaign_quest_state (
    player_id BIGINT NOT NULL,
    quest_id VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    accepted_at TIMESTAMP(3),
    completed_at TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, quest_id),
    CONSTRAINT fk_campaign_quest_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_quest_status
        CHECK (status IN ('AVAILABLE', 'ACTIVE', 'COMPLETED'))
);

CREATE TABLE player_campaign_quest_step_state (
    player_id BIGINT NOT NULL,
    quest_id VARCHAR(64) NOT NULL,
    step_id VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    completed_at TIMESTAMP(3),
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, quest_id, step_id),
    CONSTRAINT fk_campaign_quest_step_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_quest_step_status
        CHECK (status IN ('ACTIVE', 'COMPLETED'))
);

CREATE TABLE campaign_battle_session (
    battle_id VARCHAR(36) NOT NULL PRIMARY KEY,
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    battle_stage_id VARCHAR(64) NOT NULL,
    rating_rule_version VARCHAR(64) NOT NULL,
    fuel_cost INT NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_campaign_battle_session
        FOREIGN KEY (battle_id) REFERENCES battle_session (id),
    CONSTRAINT fk_campaign_battle_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_campaign_battle_mode
        CHECK (mode IN ('NORMAL', 'ELITE')),
    CONSTRAINT chk_campaign_battle_fuel CHECK (fuel_cost > 0)
);
