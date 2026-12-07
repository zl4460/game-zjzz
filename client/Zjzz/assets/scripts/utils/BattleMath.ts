import { BattlePoint } from '../models/BattleUnitModel';

export class BattleMath {
    static clamp(value: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, value));
    }

    static distance(a: BattlePoint, b: BattlePoint): number {
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    static moveTowards(
        point: BattlePoint,
        target: BattlePoint,
        maxDistance: number,
    ): boolean {
        const dx = target.x - point.x;
        const dy = target.y - point.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= maxDistance || distance < 0.0001) {
            point.x = target.x;
            point.y = target.y;
            return true;
        }
        point.x += (dx / distance) * maxDistance;
        point.y += (dy / distance) * maxDistance;
        return false;
    }

    static lerp(current: number, target: number, t: number): number {
        return current + (target - current) * t;
    }
}
