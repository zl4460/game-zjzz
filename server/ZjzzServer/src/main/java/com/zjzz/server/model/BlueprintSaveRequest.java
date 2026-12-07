package com.zjzz.server.model;

public class BlueprintSaveRequest {

    private String name;
    private String configVersion;
    private BlueprintSelection selection;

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

    public BlueprintSelection getSelection() {
        return selection;
    }

    public void setSelection(BlueprintSelection selection) {
        this.selection = selection;
    }
}
