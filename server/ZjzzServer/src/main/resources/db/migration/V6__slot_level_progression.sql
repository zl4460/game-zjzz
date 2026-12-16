CREATE TABLE player_hangar_slot_upgrade (
    player_id BIGINT NOT NULL,
    slot_key VARCHAR(32) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, slot_key),
    CONSTRAINT fk_slot_upgrade_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_slot_upgrade_level CHECK (level >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Preserve the strongest legacy part upgrade as the shared slot level.
INSERT INTO player_hangar_slot_upgrade (player_id, slot_key, level)
SELECT migrated.player_id, migrated.slot_key, MAX(migrated.level)
FROM (
    SELECT
        player_id,
        level,
        CASE
            WHEN part_def_id LIKE 'core-%' THEN 'core'
            WHEN part_def_id LIKE 'upper-%' THEN 'upper'
            WHEN part_def_id LIKE 'lower-%' THEN 'lower'
            WHEN part_def_id IN (
                'weapon-missile',
                'secondary-grenade',
                'secondary-laser',
                'secondary-flame'
            ) THEN 'secondaryWeapon'
            WHEN part_def_id LIKE 'weapon-%' THEN 'primaryWeapon'
            WHEN part_def_id LIKE 'aux-%' THEN 'aux'
            ELSE NULL
        END AS slot_key
    FROM player_part_upgrade
) migrated
WHERE migrated.slot_key IS NOT NULL
GROUP BY migrated.player_id, migrated.slot_key;
