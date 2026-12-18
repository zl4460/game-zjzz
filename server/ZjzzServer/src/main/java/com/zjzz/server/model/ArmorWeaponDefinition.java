package com.zjzz.server.model;

public class ArmorWeaponDefinition {

    private String id;
    private String kind;
    private String name;
    private String quality;
    private String tier;
    private String weaponKind;
    private String requiredMount;
    private BaseStats base = new BaseStats();
    private LoadoutWeaponVisualDefinition visual =
            new LoadoutWeaponVisualDefinition();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getKind() {
        return kind;
    }

    public void setKind(String kind) {
        this.kind = kind;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getQuality() {
        return quality;
    }

    public void setQuality(String quality) {
        this.quality = quality;
    }

    public String getTier() {
        return tier;
    }

    public void setTier(String tier) {
        this.tier = tier;
    }

    public String getWeaponKind() {
        return weaponKind;
    }

    public void setWeaponKind(String weaponKind) {
        this.weaponKind = weaponKind;
    }

    public String getRequiredMount() {
        return requiredMount;
    }

    public void setRequiredMount(String requiredMount) {
        this.requiredMount = requiredMount;
    }

    public BaseStats getBase() {
        return base;
    }

    public void setBase(BaseStats base) {
        this.base = base == null ? new BaseStats() : base;
    }

    public LoadoutWeaponVisualDefinition getVisual() {
        return visual;
    }

    public void setVisual(LoadoutWeaponVisualDefinition visual) {
        this.visual = visual == null
                ? new LoadoutWeaponVisualDefinition()
                : visual;
    }

    public static class BaseStats {

        private double damage;
        private double attackInterval;
        private double attackRange;
        private double penetration;
        private double energyCostPerShot;
        private double projectileSpeed;
        private double projectileRadius;

        public double getDamage() {
            return damage;
        }

        public void setDamage(double damage) {
            this.damage = damage;
        }

        public double getAttackInterval() {
            return attackInterval;
        }

        public void setAttackInterval(double attackInterval) {
            this.attackInterval = attackInterval;
        }

        public double getAttackRange() {
            return attackRange;
        }

        public void setAttackRange(double attackRange) {
            this.attackRange = attackRange;
        }

        public double getPenetration() {
            return penetration;
        }

        public void setPenetration(double penetration) {
            this.penetration = penetration;
        }

        public double getEnergyCostPerShot() {
            return energyCostPerShot;
        }

        public void setEnergyCostPerShot(double energyCostPerShot) {
            this.energyCostPerShot = energyCostPerShot;
        }

        public double getProjectileSpeed() {
            return projectileSpeed;
        }

        public void setProjectileSpeed(double projectileSpeed) {
            this.projectileSpeed = projectileSpeed;
        }

        public double getProjectileRadius() {
            return projectileRadius;
        }

        public void setProjectileRadius(double projectileRadius) {
            this.projectileRadius = projectileRadius;
        }
    }
}
