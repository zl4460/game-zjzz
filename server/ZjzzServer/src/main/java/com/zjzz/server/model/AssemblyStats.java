package com.zjzz.server.model;

public class AssemblyStats {

    private int hp;
    private int armor;
    private int mass;
    private double speed;
    private int firepower;
    private int energyCapacity;
    private int energyRegen;
    private int energyDemand;

    public int getHp() {
        return hp;
    }

    public void setHp(int hp) {
        this.hp = hp;
    }

    public int getArmor() {
        return armor;
    }

    public void setArmor(int armor) {
        this.armor = armor;
    }

    public int getMass() {
        return mass;
    }

    public void setMass(int mass) {
        this.mass = mass;
    }

    public double getSpeed() {
        return speed;
    }

    public void setSpeed(double speed) {
        this.speed = speed;
    }

    public int getFirepower() {
        return firepower;
    }

    public void setFirepower(int firepower) {
        this.firepower = firepower;
    }

    public int getEnergyCapacity() {
        return energyCapacity;
    }

    public void setEnergyCapacity(int energyCapacity) {
        this.energyCapacity = energyCapacity;
    }

    public int getEnergyRegen() {
        return energyRegen;
    }

    public void setEnergyRegen(int energyRegen) {
        this.energyRegen = energyRegen;
    }

    public int getEnergyDemand() {
        return energyDemand;
    }

    public void setEnergyDemand(int energyDemand) {
        this.energyDemand = energyDemand;
    }

    public void add(PartDefinition part) {
        hp += part.getHp();
        armor += part.getArmor();
        mass += part.getMass();
        firepower += part.getFirepower();
        energyCapacity += part.getEnergyCapacity();
        energyRegen += part.getEnergyRegen();
        energyDemand += part.getEnergyDemand();
        if ("LOWER".equals(part.getCategory())) {
            speed = part.getSpeed();
        }
    }
}
