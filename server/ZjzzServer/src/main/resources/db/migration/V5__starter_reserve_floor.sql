-- Ensure pre-onboarding development accounts can complete one full part-upgrade
-- acceptance pass without being blocked by partial legacy rewards.
UPDATE player_wallet
SET metal = GREATEST(metal, 600),
    crystal = GREATEST(crystal, 20),
    version = version + 1,
    updated_at = CURRENT_TIMESTAMP(3)
WHERE metal < 600
   OR crystal < 20;
