package com.zjzz.server.model;

import java.time.Instant;

public class BlueprintResponse {

    private final long id;
    private final String name;
    private final String configVersion;
    private final long version;
    private final BlueprintSelection selection;
    private final AssemblyStats stats;
    private final Instant updatedAt;

    public BlueprintResponse(
            long id,
            String name,
            String configVersion,
            long version,
            BlueprintSelection selection,
            AssemblyStats stats,
            Instant updatedAt
    ) {
        this.id = id;
        this.name = name;
        this.configVersion = configVersion;
        this.version = version;
        this.selection = selection;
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

    public BlueprintSelection getSelection() {
        return selection;
    }

    public AssemblyStats getStats() {
        return stats;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
