package com.zjzz.server.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class PartActionResponse {

    private final WalletResponse wallet;
    private final Map<String, Integer> itemInventory;
    private final Map<String, Integer> slotLevels;
    private final Map<String, Map<Integer, String>> partSockets;
    private final String message;

    public PartActionResponse(
            WalletResponse wallet,
            Map<String, Integer> itemInventory,
            Map<String, Integer> slotLevels,
            Map<String, Map<Integer, String>> partSockets,
            String message
    ) {
        this.wallet = wallet;
        this.itemInventory = new LinkedHashMap<>(itemInventory);
        this.slotLevels = new LinkedHashMap<>(slotLevels);
        this.partSockets = new LinkedHashMap<>();
        for (Map.Entry<String, Map<Integer, String>> entry : partSockets.entrySet()) {
            this.partSockets.put(entry.getKey(), new LinkedHashMap<>(entry.getValue()));
        }
        this.message = message;
    }

    public WalletResponse getWallet() {
        return wallet;
    }

    public Map<String, Integer> getItemInventory() {
        return itemInventory;
    }

    public Map<String, Integer> getSlotLevels() {
        return slotLevels;
    }

    public Map<String, Map<Integer, String>> getPartSockets() {
        return partSockets;
    }

    public String getMessage() {
        return message;
    }
}
