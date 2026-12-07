DROP TABLE IF EXISTS resource_ledger;
DROP TABLE IF EXISTS battle_session;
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

CREATE TABLE mech_blueprint (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    player_id BIGINT NOT NULL,
    name VARCHAR(64) NOT NULL,
    blueprint_json VARCHAR(4000) NOT NULL,
    computed_json VARCHAR(4000) NOT NULL,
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
