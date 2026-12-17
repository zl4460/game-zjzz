package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class LoadoutGrowthSnapshot {

    private Map<String, Integer> slotLevels = new LinkedHashMap<>();
    private Map<String, List<String>> itemSockets = new LinkedHashMap<>();

    public Map<String, Integer> getSlotLevels() {
        return slotLevels;
    }

    public void setSlotLevels(Map<String, Integer> slotLevels) {
        this.slotLevels = slotLevels == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(slotLevels);
    }

    public Map<String, List<String>> getItemSockets() {
        return itemSockets;
    }

    public void setItemSockets(Map<String, List<String>> itemSockets) {
        this.itemSockets = new LinkedHashMap<>();
        if (itemSockets == null) {
            return;
        }
        for (Map.Entry<String, List<String>> entry : itemSockets.entrySet()) {
            this.itemSockets.put(
                    entry.getKey(),
                    entry.getValue() == null
                            ? new ArrayList<>()
                            : new ArrayList<>(entry.getValue())
            );
        }
    }

    public int levelOf(String slot) {
        Integer level = slotLevels.get(slot);
        return level == null ? 1 : level;
    }

    public List<String> socketsOf(String itemId) {
        if (itemId == null) {
            return new ArrayList<>();
        }
        List<String> sockets = itemSockets.get(itemId);
        return sockets == null ? new ArrayList<>() : new ArrayList<>(sockets);
    }
}
