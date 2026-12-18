package com.zjzz.server.model;

public class ArmorDefinition {

    private String id;
    private String kind;
    private String name;
    private String quality;
    private String tier;
    private String movementType;
    private String weaponMountMode;
    private String mountCapacity;
    private BaseStats base = new BaseStats();
    private ArmorVisualDefinition visual = new ArmorVisualDefinition();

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

    public String getMovementType() {
        return movementType;
    }

    public void setMovementType(String movementType) {
        this.movementType = movementType;
    }

    public String getWeaponMountMode() {
        return weaponMountMode;
    }

    public void setWeaponMountMode(String weaponMountMode) {
        this.weaponMountMode = weaponMountMode;
    }

    public String getMountCapacity() {
        return mountCapacity;
    }

    public void setMountCapacity(String mountCapacity) {
        this.mountCapacity = mountCapacity;
    }

    public BaseStats getBase() {
        return base;
    }

    public void setBase(BaseStats base) {
        this.base = base == null ? new BaseStats() : base;
    }

    public ArmorVisualDefinition getVisual() {
        return visual;
    }

    public void setVisual(ArmorVisualDefinition visual) {
        this.visual = visual == null
                ? new ArmorVisualDefinition()
                : visual;
    }

    public static class BaseStats {

        private double maxHp;
        private double armorRating;
        private double moveSpeed;
        private double energyCapacity;
        private double energyRegen;

        public double getMaxHp() {
            return maxHp;
        }

        public void setMaxHp(double maxHp) {
            this.maxHp = maxHp;
        }

        public double getArmorRating() {
            return armorRating;
        }

        public void setArmorRating(double armorRating) {
            this.armorRating = armorRating;
        }

        public double getMoveSpeed() {
            return moveSpeed;
        }

        public void setMoveSpeed(double moveSpeed) {
            this.moveSpeed = moveSpeed;
        }

        public double getEnergyCapacity() {
            return energyCapacity;
        }

        public void setEnergyCapacity(double energyCapacity) {
            this.energyCapacity = energyCapacity;
        }

        public double getEnergyRegen() {
            return energyRegen;
        }

        public void setEnergyRegen(double energyRegen) {
            this.energyRegen = energyRegen;
        }
    }
}
