package com.zjzz.server.model;

public class CampaignBattleStartRequest {

    private long blueprintId;
    private String configVersion;
    private String campaignVersion;
    private String mode;

    public long getBlueprintId() {
        return blueprintId;
    }

    public void setBlueprintId(long blueprintId) {
        this.blueprintId = blueprintId;
    }

    public String getConfigVersion() {
        return configVersion;
    }

    public void setConfigVersion(String configVersion) {
        this.configVersion = configVersion;
    }

    public String getCampaignVersion() {
        return campaignVersion;
    }

    public void setCampaignVersion(String campaignVersion) {
        this.campaignVersion = campaignVersion;
    }

    public String getMode() {
        return mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }
}
