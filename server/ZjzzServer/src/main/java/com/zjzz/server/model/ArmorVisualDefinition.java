package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ArmorVisualDefinition {

    private String assetState;
    private String displaySouth;
    private String eightDirectionAtlas;
    private Map<String, String> directionFrames = new LinkedHashMap<>();
    private List<String> directionOrder = new ArrayList<>();
    private int frameWidth;
    private int frameHeight;
    private LoadoutVisualPoint bodyPivot = new LoadoutVisualPoint();
    private LoadoutVisualPoint turretPivot = new LoadoutVisualPoint();
    private double footprintRadius;

    public String getAssetState() {
        return assetState;
    }

    public void setAssetState(String assetState) {
        this.assetState = assetState;
    }

    public String getDisplaySouth() {
        return displaySouth;
    }

    public void setDisplaySouth(String displaySouth) {
        this.displaySouth = displaySouth;
    }

    public String getEightDirectionAtlas() {
        return eightDirectionAtlas;
    }

    public void setEightDirectionAtlas(String eightDirectionAtlas) {
        this.eightDirectionAtlas = eightDirectionAtlas;
    }

    public Map<String, String> getDirectionFrames() {
        return directionFrames;
    }

    public void setDirectionFrames(Map<String, String> directionFrames) {
        this.directionFrames = directionFrames == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(directionFrames);
    }

    public List<String> getDirectionOrder() {
        return directionOrder;
    }

    public void setDirectionOrder(List<String> directionOrder) {
        this.directionOrder = directionOrder == null
                ? new ArrayList<>()
                : new ArrayList<>(directionOrder);
    }

    public int getFrameWidth() {
        return frameWidth;
    }

    public void setFrameWidth(int frameWidth) {
        this.frameWidth = frameWidth;
    }

    public int getFrameHeight() {
        return frameHeight;
    }

    public void setFrameHeight(int frameHeight) {
        this.frameHeight = frameHeight;
    }

    public LoadoutVisualPoint getBodyPivot() {
        return bodyPivot;
    }

    public void setBodyPivot(LoadoutVisualPoint bodyPivot) {
        this.bodyPivot = bodyPivot == null
                ? new LoadoutVisualPoint()
                : bodyPivot;
    }

    public LoadoutVisualPoint getTurretPivot() {
        return turretPivot;
    }

    public void setTurretPivot(LoadoutVisualPoint turretPivot) {
        this.turretPivot = turretPivot == null
                ? new LoadoutVisualPoint()
                : turretPivot;
    }

    public double getFootprintRadius() {
        return footprintRadius;
    }

    public void setFootprintRadius(double footprintRadius) {
        this.footprintRadius = footprintRadius;
    }
}
