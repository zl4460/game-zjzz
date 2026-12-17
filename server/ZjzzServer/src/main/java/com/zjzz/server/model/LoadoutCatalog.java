package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class LoadoutCatalog {

    private String version;
    private List<ArmorDefinition> armors = new ArrayList<>();
    private List<ArmorWeaponDefinition> weapons = new ArrayList<>();

    public String getVersion() {
        return version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public List<ArmorDefinition> getArmors() {
        return armors;
    }

    public void setArmors(List<ArmorDefinition> armors) {
        this.armors = armors == null ? new ArrayList<>() : new ArrayList<>(armors);
    }

    public List<ArmorWeaponDefinition> getWeapons() {
        return weapons;
    }

    public void setWeapons(List<ArmorWeaponDefinition> weapons) {
        this.weapons = weapons == null
                ? new ArrayList<>()
                : new ArrayList<>(weapons);
    }
}
