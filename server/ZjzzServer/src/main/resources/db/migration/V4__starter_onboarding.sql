-- Accounts created before the onboarding reserve existed receive the same
-- one-time starter funds. Flyway runs this migration only once.
UPDATE player_wallet
SET metal = metal + 600,
    crystal = crystal + 20,
    version = version + 1,
    updated_at = CURRENT_TIMESTAMP(3)
WHERE metal = 0
  AND crystal = 0;
