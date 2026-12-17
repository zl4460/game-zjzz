package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class PartAssemblyDefinition {

    private String partId;
    private String sizeClass;
    private String mountCapacity;
    private String mountClass;
    private List<String> provides = new ArrayList<>();
    private List<String> requires = new ArrayList<>();
    private List<String> occupies = new ArrayList<>();
    private List<String> requiresClear = new ArrayList<>();
    private List<String> clearanceZones = new ArrayList<>();

    public String getPartId() {
        return partId;
    }

    public void setPartId(String partId) {
        this.partId = partId;
    }

    public String getSizeClass() {
        return sizeClass;
    }

    public void setSizeClass(String sizeClass) {
        this.sizeClass = sizeClass;
    }

    public String getMountCapacity() {
        return mountCapacity;
    }

    public void setMountCapacity(String mountCapacity) {
        this.mountCapacity = mountCapacity;
    }

    public String getMountClass() {
        return mountClass;
    }

    public void setMountClass(String mountClass) {
        this.mountClass = mountClass;
    }

    public List<String> getProvides() {
        return provides;
    }

    public void setProvides(List<String> provides) {
        this.provides = provides == null
                ? new ArrayList<>()
                : new ArrayList<>(provides);
    }

    public List<String> getRequires() {
        return requires;
    }

    public void setRequires(List<String> requires) {
        this.requires = requires == null
                ? new ArrayList<>()
                : new ArrayList<>(requires);
    }

    public List<String> getOccupies() {
        return occupies;
    }

    public void setOccupies(List<String> occupies) {
        this.occupies = occupies == null
                ? new ArrayList<>()
                : new ArrayList<>(occupies);
    }

    public List<String> getRequiresClear() {
        return requiresClear;
    }

    public void setRequiresClear(List<String> requiresClear) {
        this.requiresClear = requiresClear == null
                ? new ArrayList<>()
                : new ArrayList<>(requiresClear);
    }

    public List<String> getClearanceZones() {
        return clearanceZones;
    }

    public void setClearanceZones(List<String> clearanceZones) {
        this.clearanceZones = clearanceZones == null
                ? new ArrayList<>()
                : new ArrayList<>(clearanceZones);
    }
}
