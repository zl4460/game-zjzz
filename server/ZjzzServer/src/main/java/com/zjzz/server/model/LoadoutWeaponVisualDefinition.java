package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class LoadoutWeaponVisualDefinition {

    private String assetState;
    private String southSprite;
    private String eightDirectionAtlas;
    private Map<String, String> directionFrames = new LinkedHashMap<>();
    private List<String> directionOrder = new ArrayList<>();
    private Map<String, LoadoutVisualPoint> directionMuzzleOffsets =
            new LinkedHashMap<>();
    private int frameSize;
    private double displayScale;

    public String getAssetState() {
        return assetState;
    }

    public void setAssetState(String assetState) {
        this.assetState = assetState;
    }

    public String getSouthSprite() {
        return southSprite;
    }

    public void setSouthSprite(String southSprite) {
        this.southSprite = southSprite;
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

    public Map<String, LoadoutVisualPoint> getDirectionMuzzleOffsets() {
        return directionMuzzleOffsets;
    }

    public void setDirectionMuzzleOffsets(
            Map<String, LoadoutVisualPoint> directionMuzzleOffsets
    ) {
        this.directionMuzzleOffsets = directionMuzzleOffsets == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(directionMuzzleOffsets);
    }

    public int getFrameSize() {
        return frameSize;
    }

    public void setFrameSize(int frameSize) {
        this.frameSize = frameSize;
    }

    public double getDisplayScale() {
        return displayScale;
    }

    public void setDisplayScale(double displayScale) {
        this.displayScale = displayScale;
    }
}
