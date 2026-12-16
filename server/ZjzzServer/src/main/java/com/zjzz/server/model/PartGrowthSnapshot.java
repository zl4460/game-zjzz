package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class PartGrowthSnapshot {

    private Map<String, Integer> partLevels = new LinkedHashMap<>();
    private Map<String, Map<Integer, String>> partSockets = new LinkedHashMap<>();

    public PartGrowthSnapshot() {
    }

    public PartGrowthSnapshot(
            Map<String, Integer> partLevels,
            Map<String, Map<Integer, String>> partSockets
    ) {
        setPartLevels(partLevels);
        setPartSockets(partSockets);
    }

    public Map<String, Integer> getPartLevels() {
        return partLevels;
    }

    public void setPartLevels(Map<String, Integer> partLevels) {
        this.partLevels = partLevels == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(partLevels);
    }

    public Map<String, Map<Integer, String>> getPartSockets() {
        return partSockets;
    }

    public void setPartSockets(Map<String, Map<Integer, String>> partSockets) {
        this.partSockets = new LinkedHashMap<>();
        if (partSockets == null) {
            return;
        }
        for (Map.Entry<String, Map<Integer, String>> entry : partSockets.entrySet()) {
            Map<Integer, String> sockets = new LinkedHashMap<>();
            if (entry.getValue() != null) {
                for (Map.Entry<Integer, String> socket : entry.getValue().entrySet()) {
                    if (socket.getValue() != null && !socket.getValue().trim().isEmpty()) {
                        sockets.put(socket.getKey(), socket.getValue());
                    }
                }
            }
            if (!sockets.isEmpty()) {
                this.partSockets.put(entry.getKey(), sockets);
            }
        }
    }

    public int levelOf(String partId) {
        Integer level = partLevels.get(partId);
        return level == null ? 1 : Math.max(1, Math.min(5, level));
    }

    public String chipAt(String partId, int socketIndex) {
        Map<Integer, String> sockets = partSockets.get(partId);
        return sockets == null ? null : sockets.get(socketIndex);
    }
}
