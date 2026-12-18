package com.zjzz.server.model;

import java.time.Instant;

public class LoadoutBlueprintResponse {

    private final long id;
    private final String name;
    private final String configVersion;
    private final long version;
    private final LoadoutSelection selection;
    private final LoadoutGrowthSnapshot growth;
    private final LoadoutEffectiveStats stats;
    private final Instant updatedAt;

    public LoadoutBlueprintResponse(
            long id,
            String name,
            String configVersion,
            long version,
            LoadoutSelection selection,
            LoadoutGrowthSnapshot growth,
            LoadoutEffectiveStats stats,
            Instant updatedAt
    ) {
        this.id = id;
        this.name = name;
        this.configVersion = configVersion;
        this.version = version;
        this.selection = selection;
        this.growth = growth;
        this.stats = stats;
        this.updatedAt = updatedAt;
    }

    public long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getConfigVersion() {
        return configVersion;
    }

    public long getVersion() {
        return version;
    }

    public LoadoutSelection getSelection() {
        return selection;
    }

    public LoadoutGrowthSnapshot getGrowth() {
        return growth;
    }

    public LoadoutEffectiveStats getStats() {
        return stats;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
