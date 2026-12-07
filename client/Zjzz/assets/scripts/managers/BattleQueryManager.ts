import {
    BattlePoint,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import { SpatialHashGrid } from '../utils/SpatialHashGrid';

/**
 * 单位空间查询。所有索敌和分离查询都通过这里完成。
 */
export class BattleQueryManager {
    private readonly grid = new SpatialHashGrid<BattleUnitModel>(48);

    rebuild(units: Iterable<BattleUnitModel>): void {
        this.grid.clear();
        for (const unit of units) {
            if (unit.alive) {
                this.grid.insert(unit);
            }
        }
    }

    nearby(position: BattlePoint, radius: number): BattleUnitModel[] {
        return this.grid.query(position, radius);
    }

    findNearestEnemy(
        unit: BattleUnitModel,
        maxDistance: number,
        predicate?: (candidate: BattleUnitModel) => boolean,
    ): BattleUnitModel | null {
        let best: BattleUnitModel | null = null;
        let bestScore = Number.POSITIVE_INFINITY;

        for (const other of this.grid.query(unit.position, maxDistance)) {
            if (!other.alive || other.faction === unit.faction) {
                continue;
            }
            if (predicate && !predicate(other)) {
                continue;
            }
            const distance = unit.distanceTo(other);
            if (distance > maxDistance + other.radius) {
                continue;
            }
            const missingHpRatio = 1 - other.hp / other.maxHp;
            const score = distance - missingHpRatio * 24;
            if (score < bestScore) {
                best = other;
                bestScore = score;
            }
        }
        return best;
    }
}
