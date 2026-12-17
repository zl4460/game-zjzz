package com.zjzz.server.model;

public final class LoadoutEffectiveStats {

    private final ArmorStats armor;
    private final WeaponStats weapon;
    private final MilestoneStats milestones;

    public LoadoutEffectiveStats(
            ArmorStats armor,
            WeaponStats weapon,
            MilestoneStats milestones
    ) {
        this.armor = armor;
        this.weapon = weapon;
        this.milestones = milestones;
    }

    public ArmorStats getArmor() {
        return armor;
    }

    public WeaponStats getWeapon() {
        return weapon;
    }

    public MilestoneStats getMilestones() {
        return milestones;
    }

    public static final class ArmorStats {

        private final double maxHp;
        private final double armorRating;
        private final double moveSpeed;
        private final double energyCapacity;
        private final double energyRegen;

        public ArmorStats(
                double maxHp,
                double armorRating,
                double moveSpeed,
                double energyCapacity,
                double energyRegen
        ) {
            this.maxHp = maxHp;
            this.armorRating = armorRating;
            this.moveSpeed = moveSpeed;
            this.energyCapacity = energyCapacity;
            this.energyRegen = energyRegen;
        }

        public double getMaxHp() {
            return maxHp;
        }

        public double getArmorRating() {
            return armorRating;
        }

        public double getMoveSpeed() {
            return moveSpeed;
        }

        public double getEnergyCapacity() {
            return energyCapacity;
        }

        public double getEnergyRegen() {
            return energyRegen;
        }
    }

    public static final class WeaponStats {

        private final double damage;
        private final double attackInterval;
        private final double attackRange;
        private final double penetration;
        private final double energyCostPerShot;
        private final double projectileSpeed;
        private final double projectileRadius;

        public WeaponStats(
                double damage,
                double attackInterval,
                double attackRange,
                double penetration,
                double energyCostPerShot,
                double projectileSpeed,
                double projectileRadius
        ) {
            this.damage = damage;
            this.attackInterval = attackInterval;
            this.attackRange = attackRange;
            this.penetration = penetration;
            this.energyCostPerShot = energyCostPerShot;
            this.projectileSpeed = projectileSpeed;
            this.projectileRadius = projectileRadius;
        }

        public double getDamage() {
            return damage;
        }

        public double getAttackInterval() {
            return attackInterval;
        }

        public double getAttackRange() {
            return attackRange;
        }

        public double getPenetration() {
            return penetration;
        }

        public double getEnergyCostPerShot() {
            return energyCostPerShot;
        }

        public double getProjectileSpeed() {
            return projectileSpeed;
        }

        public double getProjectileRadius() {
            return projectileRadius;
        }
    }

    public static final class MilestoneStats {

        private final int armorTier;
        private final int weaponTier;
        private final double incomingDamageScale;
        private final double emergencyShieldRatio;
        private final int emergencyShieldSeconds;
        private final double weaponDamageScale;
        private final int everyNthShot;
        private final double nthShotScale;

        public MilestoneStats(
                int armorTier,
                int weaponTier,
                double incomingDamageScale,
                double emergencyShieldRatio,
                int emergencyShieldSeconds,
                double weaponDamageScale,
                int everyNthShot,
                double nthShotScale
        ) {
            this.armorTier = armorTier;
            this.weaponTier = weaponTier;
            this.incomingDamageScale = incomingDamageScale;
            this.emergencyShieldRatio = emergencyShieldRatio;
            this.emergencyShieldSeconds = emergencyShieldSeconds;
            this.weaponDamageScale = weaponDamageScale;
            this.everyNthShot = everyNthShot;
            this.nthShotScale = nthShotScale;
        }

        public int getArmorTier() {
            return armorTier;
        }

        public int getWeaponTier() {
            return weaponTier;
        }

        public double getIncomingDamageScale() {
            return incomingDamageScale;
        }

        public double getEmergencyShieldRatio() {
            return emergencyShieldRatio;
        }

        public int getEmergencyShieldSeconds() {
            return emergencyShieldSeconds;
        }

        public double getWeaponDamageScale() {
            return weaponDamageScale;
        }

        public int getEveryNthShot() {
            return everyNthShot;
        }

        public double getNthShotScale() {
            return nthShotScale;
        }
    }
}
