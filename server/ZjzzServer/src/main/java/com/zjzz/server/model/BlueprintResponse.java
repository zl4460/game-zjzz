package com.zjzz.server.model;

import java.time.Instant;
import java.util.Map;

public class BlueprintResponse {

    private final long id;
    private final String name;
    private final String configVersion;
    private final long version;
    private final BlueprintSelection selection;
    private final AssemblyStats stats;
    private final Map<String, Integer> partLevels;
    private final Map<String, Map<Integer, String>> partSockets;
    private final Instant updatedAt;

    public BlueprintResponse(
            long id,
            String name,
            String configVersion,
            long version,
            BlueprintSelection selection,
            AssemblyStats stats,
            Map<String, Integer> partLevels,
            Map<String, Map<Integer, String>> partSockets,
            Instant updatedAt
    ) {
        this.id = id;
        this.name = name;
        this.configVersion = configVersion;
        this.version = version;
        this.selection = selection;
        this.stats = stats;
        this.partLevels = partLevels;
        this.partSockets = partSockets;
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

    public Map<String, Integer> getPartLevels() {
        return partLevels;
    }

    public Map<String, Map<Integer, String>> getPartSockets() {
        return partSockets;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
