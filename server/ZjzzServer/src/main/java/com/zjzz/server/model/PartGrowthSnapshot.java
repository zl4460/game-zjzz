package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class PartGrowthSnapshot {

    private Map<String, Integer> slotLevels = new LinkedHashMap<>();
    private Map<String, Map<Integer, String>> partSockets = new LinkedHashMap<>();

    public PartGrowthSnapshot() {
    }

    public PartGrowthSnapshot(
            Map<String, Integer> slotLevels,
            Map<String, Map<Integer, String>> partSockets
    ) {
        setSlotLevels(slotLevels);
        setPartSockets(partSockets);
    }

    public Map<String, Integer> getSlotLevels() {
        return slotLevels;
    }

    public void setSlotLevels(Map<String, Integer> slotLevels) {
        this.slotLevels = slotLevels == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(slotLevels);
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

    public int levelOf(String slotKey) {
        Integer level = slotLevels.get(slotKey);
        return level == null ? 1 : Math.max(1, level);
    }

    public String chipAt(String partId, int socketIndex) {
        Map<Integer, String> sockets = partSockets.get(partId);
        return sockets == null ? null : sockets.get(socketIndex);
    }
}
