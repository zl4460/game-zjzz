package com.zjzz.server.model;

public class ChipDefinition {

    private String id;
    private String name;
    private String type;
    private String stat;
    private double baseValue;
    private String quality;
    private double value;
    private String icon;

    public ChipDefinition() {
    }

    public ChipDefinition(
            String id,
            String name,
            String type,
            String stat,
            double baseValue,
            String quality,
            double value,
            String icon
    ) {
        this.id = id;
        this.name = name;
        this.type = type;
        this.stat = stat;
        this.baseValue = baseValue;
        this.quality = quality;
        this.value = value;
        this.icon = icon;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getStat() {
        return stat;
    }

    public void setStat(String stat) {
        this.stat = stat;
    }

    public double getBaseValue() {
        return baseValue;
    }

    public void setBaseValue(double baseValue) {
        this.baseValue = baseValue;
    }

    public String getQuality() {
        return quality;
    }

    public void setQuality(String quality) {
        this.quality = quality;
    }

    public double getValue() {
        return value;
    }

    public void setValue(double value) {
        this.value = value;
    }

    public String getIcon() {
        return icon;
    }

    public void setIcon(String icon) {
        this.icon = icon;
    }
}
