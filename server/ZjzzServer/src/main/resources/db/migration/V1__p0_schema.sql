CREATE TABLE player (
    id BIGINT NOT NULL AUTO_INCREMENT,
    openid VARCHAR(64) NOT NULL,
    unionid VARCHAR(64) NULL,
    nickname VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_player_openid (openid),
    CONSTRAINT chk_player_status CHECK (status IN ('ACTIVE', 'BANNED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_wallet (
    player_id BIGINT NOT NULL,
    metal BIGINT NOT NULL DEFAULT 0,
    crystal BIGINT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id),
    CONSTRAINT fk_wallet_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_wallet_metal CHECK (metal >= 0),
    CONSTRAINT chk_wallet_crystal CHECK (crystal >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_part_inventory (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, part_def_id),
    CONSTRAINT fk_inventory_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_inventory_quantity CHECK (quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE mech_blueprint (
    id BIGINT NOT NULL AUTO_INCREMENT,
    player_id BIGINT NOT NULL,
    name VARCHAR(64) NOT NULL,
    blueprint_json JSON NOT NULL,
    computed_json JSON NOT NULL,
    config_version VARCHAR(32) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_blueprint_player (player_id, updated_at),
    CONSTRAINT fk_blueprint_player FOREIGN KEY (player_id) REFERENCES player (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE battle_session (
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    seed BIGINT NOT NULL,
    config_version VARCHAR(32) NOT NULL,
    rules_version VARCHAR(32) NOT NULL,
    blueprint_snapshot_json JSON NOT NULL,
    status VARCHAR(16) NOT NULL,
    result_json JSON NULL,
    started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    settled_at DATETIME(3) NULL,
    PRIMARY KEY (id),
    KEY idx_battle_player_started (player_id, started_at),
    CONSTRAINT fk_battle_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_battle_status CHECK (status IN ('STARTED', 'SETTLED', 'EXPIRED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE resource_ledger (
    id BIGINT NOT NULL AUTO_INCREMENT,
    player_id BIGINT NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    delta BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    reason VARCHAR(64) NOT NULL,
    ref_type VARCHAR(32) NOT NULL,
    ref_id VARCHAR(64) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_ledger_reference (player_id, resource_type, reason, ref_type, ref_id),
    KEY idx_ledger_player_created (player_id, created_at),
    CONSTRAINT fk_ledger_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_ledger_balance CHECK (balance_after >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
