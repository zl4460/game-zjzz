package com.zjzz.server.model;

public class WalletResponse {

    private final long metal;
    private final long crystal;
    private final long version;

    public WalletResponse(long metal, long crystal, long version) {
        this.metal = metal;
        this.crystal = crystal;
        this.version = version;
    }

    public long getMetal() {
        return metal;
    }

    public long getCrystal() {
        return crystal;
    }

    public long getVersion() {
        return version;
    }
}
