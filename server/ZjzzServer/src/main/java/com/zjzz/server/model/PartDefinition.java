package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class PartDefinition {

    private String id;
    private String category;
    private String name;
    private String quality;
    private String tier;
    private int interfaceLevel;
    private int mass;
    private int hp;
    private int armor;
    private int carryCapacity;
    private double speed;
    private int firepower;
    private int energyCapacity;
    private int energyRegen;
    private int energyDemand;
    private int heatRate;
    private String weaponType;
    private List<String> tags = new ArrayList<>();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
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

    public int getInterfaceLevel() {
        return interfaceLevel;
    }

    public void setInterfaceLevel(int interfaceLevel) {
        this.interfaceLevel = interfaceLevel;
    }

    public int getMass() {
        return mass;
    }

    public void setMass(int mass) {
        this.mass = mass;
    }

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

    public int getCarryCapacity() {
        return carryCapacity;
    }

    public void setCarryCapacity(int carryCapacity) {
        this.carryCapacity = carryCapacity;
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

    public int getHeatRate() {
        return heatRate;
    }

    public void setHeatRate(int heatRate) {
        this.heatRate = heatRate;
    }

    public String getWeaponType() {
        return weaponType;
    }

    public void setWeaponType(String weaponType) {
        this.weaponType = weaponType;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags == null ? new ArrayList<>() : new ArrayList<>(tags);
    }
}
