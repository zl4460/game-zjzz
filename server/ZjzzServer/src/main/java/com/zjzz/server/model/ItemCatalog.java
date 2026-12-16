package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class ItemCatalog {

    private String version;
    private List<ItemDefinition> items = new ArrayList<>();

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public List<ItemDefinition> getItems() {
        return items;
    }

    public void setItems(List<ItemDefinition> items) {
        this.items = items == null ? new ArrayList<>() : new ArrayList<>(items);
    }
}
