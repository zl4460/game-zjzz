import type { ServerProgress } from '../models/P1Model';
import type { ServerWallet } from '../models/ServerModel';

export const MAX_COMMANDER_LEVEL = 8;
export const SUPPLY_COOLDOWN_SECONDS = 180;

export type ServiceTone = 'ready' | 'info' | 'warning' | 'muted';

export interface ServiceActionState {
    enabled: boolean;
    reason: string;
    summary: string;
    tone: ServiceTone;
    metalCost: number;
    crystalCost: number;
    metalReward: number;
    crystalReward: number;
    cooldownSeconds: number;
}

export interface ServiceStates {
    repair: ServiceActionState;
    supply: ServiceActionState;
    upgrade: ServiceActionState;
}

export function getRepairCost(hullCondition: number): {
    metalCost: number;
    crystalCost: number;
} {
    const missing = Math.max(0, 100 - Math.max(0, Math.min(100, hullCondition)));
    return {
        metalCost: missing * 2,
        crystalCost: 0,
    };
}

export function getSupplyReward(level: number): {
    metalReward: number;
    crystalReward: number;
} {
    return {
        metalReward: 25 + Math.max(1, level) * 5,
        crystalReward: 1,
    };
}

export function getUpgradeCost(level: number): {
    metalCost: number;
    crystalCost: number;
} {
    const safeLevel = Math.max(1, Math.min(MAX_COMMANDER_LEVEL, level));
    return {
        metalCost: 60 + safeLevel * 40,
        crystalCost: 1 + safeLevel,
    };
}

export function formatCountdown(totalSeconds: number): string {
    const seconds = Math.max(0, Math.ceil(totalSeconds));
    const minutesPart = Math.floor(seconds / 60);
    const secondsPart = seconds % 60;
    return `${padTwo(minutesPart)}:${padTwo(secondsPart)}`;
}

function padTwo(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}

export function evaluateServiceStates(
    progress: ServerProgress,
    wallet: ServerWallet,
    nowMs = Date.now(),
): ServiceStates {
    const hull = Math.max(0, Math.min(100, progress.hullCondition));
    const level = Math.max(1, Math.min(MAX_COMMANDER_LEVEL, progress.level));

    const repairCost = getRepairCost(hull);
    const repair: ServiceActionState = hull >= 100
        ? {
            enabled: false,
            reason: '主机甲状态完好，无需维修',
            summary: '已完好',
            tone: 'muted' as const,
            metalCost: 0,
            crystalCost: 0,
            metalReward: 0,
            crystalReward: 0,
            cooldownSeconds: 0,
        }
        : wallet.metal < repairCost.metalCost
            ? {
                enabled: false,
                reason: `维修需要 ${repairCost.metalCost} 金属，当前可用 ${wallet.metal}`,
                summary: `缺${repairCost.metalCost}金`,
                tone: 'warning' as const,
                ...repairCost,
                metalReward: 0,
                crystalReward: 0,
                cooldownSeconds: 0,
            }
            : {
                enabled: true,
                reason: '',
                summary: `需${repairCost.metalCost}金`,
                tone: 'ready' as const,
                ...repairCost,
                metalReward: 0,
                crystalReward: 0,
                cooldownSeconds: 0,
            };

    const supplyReward = getSupplyReward(level);
    const supplyReadyMs = Date.parse(progress.supplyReadyAt);
    const supplyCooldownSeconds = Number.isFinite(supplyReadyMs)
        ? Math.max(0, Math.ceil((supplyReadyMs - nowMs) / 1000))
        : 0;
    const supply: ServiceActionState = supplyCooldownSeconds > 0
        ? {
            enabled: false,
            reason: `补给仍在生产中，还需 ${formatCountdown(supplyCooldownSeconds)}`,
            summary: `冷却 ${formatCountdown(supplyCooldownSeconds)}`,
            tone: 'info',
            metalCost: 0,
            crystalCost: 0,
            ...supplyReward,
            cooldownSeconds: supplyCooldownSeconds,
        }
        : {
            enabled: true,
            reason: '',
            summary: `${supplyReward.metalReward}金+1晶`,
            tone: 'ready',
            metalCost: 0,
            crystalCost: 0,
            ...supplyReward,
            cooldownSeconds: 0,
        };

    const upgradeCost = getUpgradeCost(level);
    const upgrade: ServiceActionState = level >= MAX_COMMANDER_LEVEL
        ? {
            enabled: false,
            reason: '指挥等级已达到上限',
            summary: '已满级',
            tone: 'muted',
            metalCost: 0,
            crystalCost: 0,
            metalReward: 0,
            crystalReward: 0,
            cooldownSeconds: 0,
        }
        : (
            wallet.metal < upgradeCost.metalCost
            || wallet.crystal < upgradeCost.crystalCost
        )
            ? {
                enabled: false,
                reason: `升级需要 ${upgradeCost.metalCost} 金属和 ${upgradeCost.crystalCost} 晶体，当前资源不足`,
                summary: `缺${upgradeCost.metalCost}金${upgradeCost.crystalCost}晶`,
                tone: 'warning',
                ...upgradeCost,
                metalReward: 0,
                crystalReward: 0,
                cooldownSeconds: 0,
            }
            : {
                enabled: true,
                reason: '',
                summary: `${upgradeCost.metalCost}金+${upgradeCost.crystalCost}晶`,
                tone: 'ready',
                ...upgradeCost,
                metalReward: 0,
                crystalReward: 0,
                cooldownSeconds: 0,
            };

    return { repair, supply, upgrade };
}
