package com.zjzz.server.model;

public class ItemDefinition {

    private String id;
    private String name;
    private String category;
    private String icon;
    private String description;
    private String source;
    private String usage;
    private int starterQuantity;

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

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getIcon() {
        return icon;
    }

    public void setIcon(String icon) {
        this.icon = icon;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getSource() {
        return source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getUsage() {
        return usage;
    }

    public void setUsage(String usage) {
        this.usage = usage;
    }

    public int getStarterQuantity() {
        return starterQuantity;
    }

    public void setStarterQuantity(int starterQuantity) {
        this.starterQuantity = starterQuantity;
    }
}
