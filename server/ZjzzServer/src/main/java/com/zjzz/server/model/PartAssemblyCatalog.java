package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class PartAssemblyCatalog {

    private String version;
    private List<PartAssemblyDefinition> parts = new ArrayList<>();

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public List<PartAssemblyDefinition> getParts() {
        return parts;
    }

    public void setParts(List<PartAssemblyDefinition> parts) {
        this.parts = parts == null ? new ArrayList<>() : new ArrayList<>(parts);
    }
}
