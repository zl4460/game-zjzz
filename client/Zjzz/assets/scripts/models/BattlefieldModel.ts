import { BattleProjectileModel } from './BattleProjectileModel';
import { BattleResultModel } from './BattleResultModel';
import { SquadModel } from './SquadModel';
import { BattleUnitModel } from './BattleUnitModel';
import {
    RuntimeRoute,
    StageDefinition,
} from './StageModel';

export type BattleMode = 'STRESS' | 'CAMPAIGN' | 'MISSION';
export type CampaignWaveState =
    | 'FIGHTING'
    | 'CLEARED'
    | 'BOSS'
    | 'VICTORY'
    | 'DEFEAT';

export class BattlefieldModel {
    readonly units = new Map<string, BattleUnitModel>();
    readonly squads = new Map<string, SquadModel>();
    readonly projectiles: BattleProjectileModel[] = [];
    elapsedSeconds = 0;
    tick = 0;
    result: BattleResultModel | null = null;
    mode: BattleMode = 'STRESS';
    waveNumber = 0;
    waveCount = 0;
    waveState: CampaignWaveState = 'FIGHTING';
    waveCountdown = 0;
    stage: StageDefinition | null = null;
    missionPhase: 'ACTIVE' | 'RESULT_PENDING' | 'VICTORY' | 'DEFEAT' = 'ACTIVE';
    missionStatusText = '';
    missionObjectiveCount = 0;
    missionCompleteCount = 0;

    get aliveUnits(): BattleUnitModel[] {
        return [...this.units.values()].filter((unit) => unit.alive);
    }

    aliveCount(faction: BattleUnitModel['faction']): number {
        let count = 0;
        for (const unit of this.units.values()) {
            if (unit.faction === faction && unit.alive && !unit.isStructure) {
                count += 1;
            }
        }
        return count;
    }

    routeFor(unit: BattleUnitModel): RuntimeRoute | null {
        if (!unit.routeId || !this.stage) {
            return null;
        }
        return this.stage.map.routes[unit.routeId] ?? null;
    }
}
