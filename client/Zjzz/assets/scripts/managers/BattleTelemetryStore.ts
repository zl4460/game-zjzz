import type { KeyValueStorage } from './BlueprintStore';
import type { LoadoutCombatTelemetry } from '../models/LoadoutCombatModel';
import type { BattleResultModel } from '../models/BattleResultModel';
import type { LoadoutProfileData } from '../models/LoadoutProfileModel';

const DEFAULT_KEY = 'zjzz.battle-telemetry.v1';
const DEFAULT_LIMIT = 50;

export interface BattleTelemetryReport {
    readonly schemaVersion: 1;
    readonly recordedAt: string;
    readonly stageId: string;
    readonly result: {
        readonly winner: BattleResultModel['winner'];
        readonly reason: string;
        readonly durationSeconds: number;
        readonly waveReached: number;
        readonly bossDefeated: boolean;
    };
    readonly loadout: {
        readonly armorId: string;
        readonly weaponId: string;
        readonly armorLevel: number;
        readonly weaponLevel: number;
        readonly armorChips: readonly [string | null, string | null];
        readonly weaponChips: readonly [string | null, string | null];
    };
    readonly unit: {
        readonly hpRemaining: number;
        readonly maxHp: number;
        readonly shieldRemaining: number;
        readonly kills: number;
    };
    readonly combat: LoadoutCombatTelemetry;
}

export function createBattleTelemetryReport(input: {
    readonly stageId: string;
    readonly result: BattleResultModel;
    readonly waveReached: number;
    readonly bossDefeated: boolean;
    readonly profile: LoadoutProfileData;
    readonly hpRemaining: number;
    readonly maxHp: number;
    readonly shieldRemaining: number;
    readonly kills: number;
    readonly combat: LoadoutCombatTelemetry;
}): BattleTelemetryReport {
    const profile = input.profile;
    return {
        schemaVersion: 1,
        recordedAt: new Date().toISOString(),
        stageId: input.stageId,
        result: {
            winner: input.result.winner,
            reason: input.result.reason,
            durationSeconds: round2(input.result.durationSeconds),
            waveReached: Math.max(0, Math.trunc(input.waveReached)),
            bossDefeated: input.bossDefeated,
        },
        loadout: {
            armorId: profile.armorId,
            weaponId: profile.weaponId,
            armorLevel: profile.slotLevels.armor,
            weaponLevel: profile.slotLevels.weapon,
            armorChips: chipsFor(profile, profile.armorId),
            weaponChips: chipsFor(profile, profile.weaponId),
        },
        unit: {
            hpRemaining: round2(Math.max(0, input.hpRemaining)),
            maxHp: round2(Math.max(0, input.maxHp)),
            shieldRemaining: round2(Math.max(0, input.shieldRemaining)),
            kills: Math.max(0, Math.trunc(input.kills)),
        },
        combat: input.combat,
    };
}

export class BattleTelemetryStore {
    constructor(
        private readonly storage: KeyValueStorage,
        private readonly key = DEFAULT_KEY,
        private readonly limit = DEFAULT_LIMIT,
    ) {}

    append(report: BattleTelemetryReport): void {
        const reports = this.load();
        reports.push(report);
        this.storage.setItem(
            this.key,
            JSON.stringify(reports.slice(-Math.max(1, this.limit))),
        );
    }

    load(): BattleTelemetryReport[] {
        const raw = this.storage.getItem(this.key);
        if (!raw) {
            return [];
        }
        try {
            const value = JSON.parse(raw) as unknown;
            return Array.isArray(value)
                ? value.filter(isTelemetryReport)
                : [];
        } catch {
            return [];
        }
    }

    clear(): void {
        this.storage.setItem(this.key, '[]');
    }
}

function chipsFor(
    profile: LoadoutProfileData,
    itemId: string,
): [string | null, string | null] {
    const sockets = profile.itemSockets[itemId];
    return [sockets?.[0] ?? null, sockets?.[1] ?? null];
}

function isTelemetryReport(value: unknown): value is BattleTelemetryReport {
    if (!value || typeof value !== 'object') {
        return false;
    }
    const report = value as Partial<BattleTelemetryReport>;
    return report.schemaVersion === 1
        && typeof report.recordedAt === 'string'
        && typeof report.stageId === 'string'
        && Boolean(report.result)
        && Boolean(report.loadout)
        && Boolean(report.unit)
        && Boolean(report.combat);
}

function round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
