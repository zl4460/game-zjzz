package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class PartCatalog {

    private String version;
    private List<PartDefinition> parts = new ArrayList<>();

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public List<PartDefinition> getParts() {
        return parts;
    }

    public void setParts(List<PartDefinition> parts) {
        this.parts = parts == null ? new ArrayList<>() : new ArrayList<>(parts);
    }
}
