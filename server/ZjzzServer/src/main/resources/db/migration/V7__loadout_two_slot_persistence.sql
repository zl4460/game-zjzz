CREATE TABLE player_loadout_blueprint (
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
    UNIQUE KEY uk_loadout_blueprint_player (player_id),
    CONSTRAINT fk_loadout_blueprint_player
        FOREIGN KEY (player_id) REFERENCES player (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_loadout_slot_upgrade (
    player_id BIGINT NOT NULL,
    slot_key VARCHAR(16) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, slot_key),
    CONSTRAINT fk_loadout_upgrade_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_loadout_upgrade_slot
        CHECK (slot_key IN ('armor', 'weapon')),
    CONSTRAINT chk_loadout_upgrade_level
        CHECK (level BETWEEN 1 AND 9999)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_loadout_sockets (
    player_id BIGINT NOT NULL,
    item_id VARCHAR(64) NOT NULL,
    socket_index INT NOT NULL,
    chip_id VARCHAR(64) NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, item_id, socket_index),
    CONSTRAINT fk_loadout_socket_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_loadout_socket_index
        CHECK (socket_index IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_loadout_chip_inventory (
    player_id BIGINT NOT NULL,
    chip_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, chip_id),
    CONSTRAINT fk_loadout_chip_inventory_player
        FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_loadout_chip_inventory_quantity
        CHECK (quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-armor-hp-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-armor-hp-common'
);

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-armor-armor-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-armor-armor-common'
);

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-armor-energy-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-armor-energy-common'
);

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-weapon-firepower-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-weapon-firepower-common'
);

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-weapon-rate-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-weapon-rate-common'
);

INSERT INTO player_loadout_chip_inventory (player_id, chip_id, quantity)
SELECT p.id, 'chip-weapon-penetration-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_loadout_chip_inventory i
    WHERE i.player_id = p.id AND i.chip_id = 'chip-weapon-penetration-common'
);
