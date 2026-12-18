package com.zjzz.server.model;

public class LoadoutBlueprintSaveRequest {

    private String name;
    private String configVersion;
    private LoadoutSelection selection;

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getConfigVersion() {
        return configVersion;
    }

    public void setConfigVersion(String configVersion) {
        this.configVersion = configVersion;
    }

    public LoadoutSelection getSelection() {
        return selection;
    }

    public void setSelection(LoadoutSelection selection) {
        this.selection = selection;
    }
}
