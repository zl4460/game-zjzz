package com.zjzz.server.model;

import java.util.ArrayList;
import java.util.List;

public class LoadoutChipDefinition {

    private final String id;
    private final String name;
    private final String slot;
    private final String family;
    private final String quality;
    private final List<Effect> effects;

    public LoadoutChipDefinition(
            String id,
            String name,
            String slot,
            String family,
            String quality,
            List<Effect> effects
    ) {
        this.id = id;
        this.name = name;
        this.slot = slot;
        this.family = family;
        this.quality = quality;
        this.effects = new ArrayList<>(effects);
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getSlot() {
        return slot;
    }

    public String getFamily() {
        return family;
    }

    public String getQuality() {
        return quality;
    }

    public List<Effect> getEffects() {
        return new ArrayList<>(effects);
    }

    public static class Effect {

        private final String stat;
        private final double value;

        public Effect(String stat, double value) {
            this.stat = stat;
            this.value = value;
        }

        public String getStat() {
            return stat;
        }

        public double getValue() {
            return value;
        }
    }
}
