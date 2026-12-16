CREATE TABLE player_item_inventory (
    player_id BIGINT NOT NULL,
    item_id VARCHAR(64) NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, item_id),
    CONSTRAINT fk_item_inventory_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_item_inventory_quantity CHECK (quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_part_upgrade (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, part_def_id),
    CONSTRAINT fk_part_upgrade_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_part_upgrade_level CHECK (level BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_part_sockets (
    player_id BIGINT NOT NULL,
    part_def_id VARCHAR(64) NOT NULL,
    socket_index INT NOT NULL,
    chip_item_id VARCHAR(64) NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, part_def_id, socket_index),
    CONSTRAINT fk_part_socket_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_part_socket_index CHECK (socket_index IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE mech_blueprint
    ADD COLUMN growth_json JSON NULL AFTER computed_json;

INSERT INTO player_item_inventory (player_id, item_id, quantity)
SELECT p.id, 'calibration_chip', 12 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_item_inventory i
    WHERE i.player_id = p.id AND i.item_id = 'calibration_chip'
);

INSERT INTO player_item_inventory (player_id, item_id, quantity)
SELECT p.id, 'chip-firepower-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_item_inventory i
    WHERE i.player_id = p.id AND i.item_id = 'chip-firepower-common'
);

INSERT INTO player_item_inventory (player_id, item_id, quantity)
SELECT p.id, 'chip-armor-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_item_inventory i
    WHERE i.player_id = p.id AND i.item_id = 'chip-armor-common'
);

INSERT INTO player_item_inventory (player_id, item_id, quantity)
SELECT p.id, 'chip-energy-common', 2 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_item_inventory i
    WHERE i.player_id = p.id AND i.item_id = 'chip-energy-common'
);

INSERT INTO player_item_inventory (player_id, item_id, quantity)
SELECT p.id, 'chip-regen-common', 1 FROM player p
WHERE NOT EXISTS (
    SELECT 1 FROM player_item_inventory i
    WHERE i.player_id = p.id AND i.item_id = 'chip-regen-common'
);
