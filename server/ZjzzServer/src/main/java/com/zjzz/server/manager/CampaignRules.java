package com.zjzz.server.manager;

import com.zjzz.server.model.CampaignCatalog.FuelConfig;
import com.zjzz.server.model.CampaignCatalog.RatingCondition;
import com.zjzz.server.model.CampaignCatalog.RatingRuleSet;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

public final class CampaignRules {

    private CampaignRules() {
    }

    public static FuelRecovery recover(
            int storedFuel,
            Instant recoveryAnchorAt,
            FuelConfig config,
            Instant now
    ) {
        int safeFuel = Math.max(0, Math.min(config.getCap(), storedFuel));
        if (safeFuel >= config.getCap()) {
            return new FuelRecovery(config.getCap(), now, 0, true);
        }
        Instant anchor = recoveryAnchorAt == null ? now : recoveryAnchorAt;
        if (anchor.isAfter(now)) {
            anchor = now;
        }
        long intervalMs = config.getSecondsPerPoint() * 1000L;
        long elapsedMs = Duration.between(anchor, now).toMillis();
        long recoveredPoints = Math.max(0, elapsedMs / intervalMs);
        int recoveredFuel = (int) Math.min(
                config.getCap(),
                (long) safeFuel + recoveredPoints
        );
        if (recoveredFuel >= config.getCap()) {
            return new FuelRecovery(config.getCap(), now, 0, true);
        }
        Instant nextAnchor = anchor.plusMillis(recoveredPoints * intervalMs);
        long elapsedRemainder = Math.max(
                0,
                Duration.between(nextAnchor, now).toMillis()
        );
        int secondsToNext = (int) Math.ceil(
                Math.max(0, intervalMs - elapsedRemainder) / 1000.0
        );
        long fuelMissing = config.getCap() - recoveredFuel;
        Instant fullAt = now.plusSeconds(
                fuelMissing * (long) config.getSecondsPerPoint()
        );
        return new FuelRecovery(
                recoveredFuel,
                nextAnchor,
                secondsToNext,
                false,
                fullAt
        );
    }

    public static String rating(
            RatingRuleSet rules,
            boolean victory,
            long durationMs,
            double hpRatio,
            boolean bossDefeated,
            int optionalCompleted,
            int optionalTotal,
            int protectedTargetsLost
    ) {
        if (!victory) {
            return null;
        }
        if (matches(
                rules.getPerfect(),
                durationMs,
                hpRatio,
                bossDefeated,
                optionalCompleted,
                optionalTotal,
                protectedTargetsLost
        )) {
            return CampaignCatalogManager.RATING_PERFECT;
        }
        if (matches(
                rules.getExcellent(),
                durationMs,
                hpRatio,
                bossDefeated,
                optionalCompleted,
                optionalTotal,
                protectedTargetsLost
        )) {
            return CampaignCatalogManager.RATING_EXCELLENT;
        }
        return CampaignCatalogManager.RATING_CLEAR;
    }

    public static int ratingRank(String rating) {
        if (CampaignCatalogManager.RATING_PERFECT.equals(rating)) {
            return 3;
        }
        if (CampaignCatalogManager.RATING_EXCELLENT.equals(rating)) {
            return 2;
        }
        if (CampaignCatalogManager.RATING_CLEAR.equals(rating)) {
            return 1;
        }
        return 0;
    }

    public static String betterRating(String current, String candidate) {
        return ratingRank(candidate) > ratingRank(current)
                ? candidate
                : current;
    }

    private static boolean matches(
            List<RatingCondition> conditions,
            long durationMs,
            double hpRatio,
            boolean bossDefeated,
            int optionalCompleted,
            int optionalTotal,
            int protectedTargetsLost
    ) {
        if (conditions.isEmpty()) {
            return false;
        }
        for (RatingCondition condition : conditions) {
            if (!matches(
                    condition,
                    durationMs,
                    hpRatio,
                    bossDefeated,
                    optionalCompleted,
                    optionalTotal,
                    protectedTargetsLost
            )) {
                return false;
            }
        }
        return true;
    }

    private static boolean matches(
            RatingCondition condition,
            long durationMs,
            double hpRatio,
            boolean bossDefeated,
            int optionalCompleted,
            int optionalTotal,
            int protectedTargetsLost
    ) {
        switch (condition.getType()) {
            case "MAX_DURATION":
                return durationMs <= condition.getValue();
            case "MIN_HP_RATIO":
                return hpRatio >= condition.getValue();
            case "BOSS_DEFEATED":
                return bossDefeated;
            case "OPTIONAL_OBJECTIVE_RATIO":
                if (optionalTotal <= 0) {
                    return false;
                }
                return optionalCompleted * 1.0 / optionalTotal
                        >= condition.getValue();
            case "NO_PROTECTED_TARGET_LOST":
                return protectedTargetsLost <= condition.getValue();
            default:
                return false;
        }
    }

    public static class FuelRecovery {
        private final int fuel;
        private final Instant recoveryAnchorAt;
        private final int secondsToNextPoint;
        private final boolean full;
        private final Instant fullAt;

        public FuelRecovery(
                int fuel,
                Instant recoveryAnchorAt,
                int secondsToNextPoint,
                boolean full
        ) {
            this(
                    fuel,
                    recoveryAnchorAt,
                    secondsToNextPoint,
                    full,
                    recoveryAnchorAt
            );
        }

        public FuelRecovery(
                int fuel,
                Instant recoveryAnchorAt,
                int secondsToNextPoint,
                boolean full,
                Instant fullAt
        ) {
            this.fuel = fuel;
            this.recoveryAnchorAt = recoveryAnchorAt;
            this.secondsToNextPoint = secondsToNextPoint;
            this.full = full;
            this.fullAt = fullAt;
        }

        public int getFuel() {
            return fuel;
        }

        public Instant getRecoveryAnchorAt() {
            return recoveryAnchorAt;
        }

        public int getSecondsToNextPoint() {
            return secondsToNextPoint;
        }

        public boolean isFull() {
            return full;
        }

        public Instant getFullAt() {
            return fullAt;
        }
    }
}
