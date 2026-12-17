package com.zjzz.server.model;

public final class LoadoutShotDamage {

    private final int firedShotNumber;
    private final double outgoingDamage;
    private final double effectiveArmor;
    private final double mitigationRatio;
    private final double afterArmorDamage;
    private final double finalDamage;

    public LoadoutShotDamage(
            int firedShotNumber,
            double outgoingDamage,
            double effectiveArmor,
            double mitigationRatio,
            double afterArmorDamage,
            double finalDamage
    ) {
        this.firedShotNumber = firedShotNumber;
        this.outgoingDamage = outgoingDamage;
        this.effectiveArmor = effectiveArmor;
        this.mitigationRatio = mitigationRatio;
        this.afterArmorDamage = afterArmorDamage;
        this.finalDamage = finalDamage;
    }

    public int getFiredShotNumber() {
        return firedShotNumber;
    }

    public double getOutgoingDamage() {
        return outgoingDamage;
    }

    public double getEffectiveArmor() {
        return effectiveArmor;
    }

    public double getMitigationRatio() {
        return mitigationRatio;
    }

    public double getAfterArmorDamage() {
        return afterArmorDamage;
    }

    public double getFinalDamage() {
        return finalDamage;
    }
}
