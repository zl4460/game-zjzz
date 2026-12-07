import { BattleFaction } from './BattleUnitModel';

export class BattleResultModel {
    constructor(
        readonly winner: BattleFaction | 'DRAW',
        readonly reason: string,
        readonly durationSeconds: number,
        readonly playerKills: number,
        readonly enemyKills: number,
    ) {}
}
