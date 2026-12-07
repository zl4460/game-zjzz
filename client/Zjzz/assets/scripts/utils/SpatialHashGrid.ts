import { BattlePoint } from '../models/BattleUnitModel';

/**
 * 二维空间分桶。WarTest 用它避免每个单位扫描全部 62 个单位。
 */
export class SpatialHashGrid<T extends { position: BattlePoint }> {
    private readonly cells = new Map<string, T[]>();

    constructor(readonly cellSize = 48) {}

    clear(): void {
        this.cells.clear();
    }

    insert(item: T): void {
        const key = this.keyFor(item.position.x, item.position.y);
        const bucket = this.cells.get(key);
        if (bucket) {
            bucket.push(item);
        } else {
            this.cells.set(key, [item]);
        }
    }

    query(position: BattlePoint, radius: number): T[] {
        const minX = Math.floor((position.x - radius) / this.cellSize);
        const maxX = Math.floor((position.x + radius) / this.cellSize);
        const minY = Math.floor((position.y - radius) / this.cellSize);
        const maxY = Math.floor((position.y + radius) / this.cellSize);
        const result: T[] = [];

        for (let x = minX; x <= maxX; x += 1) {
            for (let y = minY; y <= maxY; y += 1) {
                const bucket = this.cells.get(`${x}:${y}`);
                if (bucket) {
                    result.push(...bucket);
                }
            }
        }
        return result;
    }

    private keyFor(x: number, y: number): string {
        return `${Math.floor(x / this.cellSize)}:${Math.floor(y / this.cellSize)}`;
    }
}
