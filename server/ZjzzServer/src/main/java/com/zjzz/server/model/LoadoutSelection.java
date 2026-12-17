package com.zjzz.server.model;

public class LoadoutSelection {

    private String armorId;
    private String weaponId;

    public LoadoutSelection() {
    }

    public LoadoutSelection(String armorId, String weaponId) {
        this.armorId = armorId;
        this.weaponId = weaponId;
    }

    public String getArmorId() {
        return armorId;
    }

    public void setArmorId(String armorId) {
        this.armorId = armorId;
    }

    public String getWeaponId() {
        return weaponId;
    }

    public void setWeaponId(String weaponId) {
        this.weaponId = weaponId;
    }
}
