package com.zjzz.server.model;

public class LoadoutWeaponVisualDefinition {

    private String assetState;
    private String southSprite;
    private int frameSize;
    private LoadoutVisualPoint pivot = new LoadoutVisualPoint();
    private LoadoutVisualPoint muzzleOffset = new LoadoutVisualPoint();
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

    public int getFrameSize() {
        return frameSize;
    }

    public void setFrameSize(int frameSize) {
        this.frameSize = frameSize;
    }

    public LoadoutVisualPoint getPivot() {
        return pivot;
    }

    public void setPivot(LoadoutVisualPoint pivot) {
        this.pivot = pivot == null ? new LoadoutVisualPoint() : pivot;
    }

    public LoadoutVisualPoint getMuzzleOffset() {
        return muzzleOffset;
    }

    public void setMuzzleOffset(LoadoutVisualPoint muzzleOffset) {
        this.muzzleOffset = muzzleOffset == null
                ? new LoadoutVisualPoint()
                : muzzleOffset;
    }

    public double getDisplayScale() {
        return displayScale;
    }

    public void setDisplayScale(double displayScale) {
        this.displayScale = displayScale;
    }
}
