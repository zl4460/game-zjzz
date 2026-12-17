import { BlueprintSelection } from './BlueprintModel';
import { GROWTH_SLOTS, GrowthSlot } from './PartGrowthModel';

export type SlotMilestoneTier = 0 | 3 | 5;

export type SlotMilestoneTiers = Readonly<Record<
    GrowthSlot,
    SlotMilestoneTier
>>;

export interface SlotMilestoneDefinition {
    readonly level: 3 | 5;
    readonly name: string;
    readonly description: string;
}

export const SLOT_MILESTONES: Readonly<Record<
    GrowthSlot,
    readonly SlotMilestoneDefinition[]
>> = Object.freeze({
    core: Object.freeze([
        Object.freeze({
            level: 3,
            name: '循环增益',
            description: '全部武器冷却缩短 8%',
        }),
        Object.freeze({
            level: 5,
            name: '击杀回充',
            description: '击杀时全部武器冷却减少 0.45 秒',
        }),
    ]),
    upper: Object.freeze([
        Object.freeze({
            level: 3,
            name: '复合装甲',
            description: '受到伤害降低 8%',
        }),
        Object.freeze({
            level: 5,
            name: '应急力场',
            description: '每场一次，血量低于 35% 时获得 20% 护盾 8 秒',
        }),
    ]),
    lower: Object.freeze([
        Object.freeze({
            level: 3,
            name: '机动强化',
            description: '主机甲移动速度提高 10%',
        }),
        Object.freeze({
            level: 5,
            name: '推进蓄能',
            description: '移动蓄能 2 秒，下一发伤害提高 25%',
        }),
    ]),
    primaryWeapon: Object.freeze([
        Object.freeze({
            level: 3,
            name: '主炮校准',
            description: '主武器伤害提高 12%',
        }),
        Object.freeze({
            level: 5,
            name: '四发强化',
            description: '每第 4 发主武器伤害提高 60%',
        }),
    ]),
    secondaryWeapon: Object.freeze([
        Object.freeze({
            level: 3,
            name: '副炮联动',
            description: '副武器冷却缩短 15%',
        }),
        Object.freeze({
            level: 5,
            name: '双联齐射',
            description: '副武器额外发射 1 枚 55% 伤害弹丸',
        }),
    ]),
    aux: Object.freeze([
        Object.freeze({
            level: 3,
            name: '战地维修',
            description: '每 8 秒恢复最大耐久的 2%',
        }),
        Object.freeze({
            level: 5,
            name: '维修护盾',
            description: '每 6 秒回复 3%，低血另获 6% 护盾 4 秒',
        }),
    ]),
} as const);

export const SLOT_MILESTONE_EFFECTS = Object.freeze({
    coreCooldownScale: 0.92,
    coreKillRefundSeconds: 0.45,
    upperDamageScale: 0.92,
    upperEmergencyHpRatio: 0.35,
    upperEmergencyShieldRatio: 0.2,
    upperEmergencyShieldSeconds: 8,
    lowerSpeedScale: 1.1,
    lowerChargeSeconds: 2,
    lowerChargedShotScale: 1.25,
    primaryDamageScale: 1.12,
    primaryFourthShotScale: 1.6,
    secondaryCooldownScale: 0.85,
    secondaryExtraShotScale: 0.55,
    auxLv3Interval: 8,
    auxLv3HealRatio: 0.02,
    auxLv5Interval: 6,
    auxLv5HealRatio: 0.03,
    auxLv5ShieldHpRatio: 0.5,
    auxLv5ShieldRatio: 0.06,
    auxLv5ShieldSeconds: 4,
});

export function emptySlotMilestoneTiers(): SlotMilestoneTiers {
    return {
        core: 0,
        upper: 0,
        lower: 0,
        primaryWeapon: 0,
        secondaryWeapon: 0,
        aux: 0,
    };
}

export function slotMilestoneTier(level: number): SlotMilestoneTier {
    if (level >= 5) {
        return 5;
    }
    if (level >= 3) {
        return 3;
    }
    return 0;
}

export function resolveSlotMilestoneTiers(
    slotLevels: Readonly<Record<string, number>> | undefined,
    selection?: BlueprintSelection,
): SlotMilestoneTiers {
    const levels = slotLevels ?? {};
    const tier = (slot: GrowthSlot): SlotMilestoneTier => {
        if (selection && !selection[slot]) {
            return 0;
        }
        return slotMilestoneTier(levels[slot] ?? 1);
    };
    return {
        core: tier('core'),
        upper: tier('upper'),
        lower: tier('lower'),
        primaryWeapon: tier('primaryWeapon'),
        secondaryWeapon: tier('secondaryWeapon'),
        aux: tier('aux'),
    };
}

export function activeSlotMilestoneCount(
    tiers: SlotMilestoneTiers,
): number {
    return GROWTH_SLOTS.reduce(
        (count, slot) => count
            + (tiers[slot] >= 5 ? 2 : tiers[slot] >= 3 ? 1 : 0),
        0,
    );
}
