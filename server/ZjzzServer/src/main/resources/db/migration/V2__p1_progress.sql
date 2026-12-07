CREATE TABLE player_progress (
    player_id BIGINT NOT NULL,
    commander_level INT NOT NULL DEFAULT 1,
    xp INT NOT NULL DEFAULT 0,
    hull_condition INT NOT NULL DEFAULT 100,
    main_progress INT NOT NULL DEFAULT 0,
    arena_rating INT NOT NULL DEFAULT 1000,
    supply_ready_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id),
    CONSTRAINT fk_progress_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_progress_level CHECK (commander_level BETWEEN 1 AND 8),
    CONSTRAINT chk_progress_xp CHECK (xp >= 0),
    CONSTRAINT chk_progress_hull CHECK (hull_condition BETWEEN 0 AND 100),
    CONSTRAINT chk_progress_main CHECK (main_progress BETWEEN 0 AND 100),
    CONSTRAINT chk_progress_rating CHECK (arena_rating >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_stage_progress (
    player_id BIGINT NOT NULL,
    stage_id VARCHAR(64) NOT NULL,
    attempts INT NOT NULL DEFAULT 1,
    completions INT NOT NULL DEFAULT 0,
    best_duration_ms BIGINT NULL,
    last_result VARCHAR(16) NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (player_id, stage_id),
    CONSTRAINT fk_stage_progress_player FOREIGN KEY (player_id) REFERENCES player (id),
    CONSTRAINT chk_stage_attempts CHECK (attempts > 0),
    CONSTRAINT chk_stage_completions CHECK (completions >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
