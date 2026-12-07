import { BattlePoint } from '../models/BattleUnitModel';
import {
    RuntimeMapElement,
    StageDefinition,
} from '../models/StageModel';

interface FlowField {
    targetCell: number;
    integration: Float64Array;
    lastUsed: number;
}

class MinHeap {
    private readonly indices: number[] = [];
    private readonly values: number[] = [];

    get size(): number {
        return this.indices.length;
    }

    push(index: number, value: number): void {
        let child = this.indices.length;
        this.indices.push(index);
        this.values.push(value);
        while (child > 0) {
            const parent = Math.floor((child - 1) / 2);
            if (this.values[parent] <= value) {
                break;
            }
            this.indices[child] = this.indices[parent];
            this.values[child] = this.values[parent];
            child = parent;
        }
        this.indices[child] = index;
        this.values[child] = value;
    }

    pop(): { index: number; value: number } | null {
        if (this.indices.length === 0) {
            return null;
        }
        const result = {
            index: this.indices[0],
            value: this.values[0],
        };
        const lastIndex = this.indices.pop() as number;
        const lastValue = this.values.pop() as number;
        if (this.indices.length > 0) {
            let parent = 0;
            while (true) {
                let child = parent * 2 + 1;
                if (child >= this.indices.length) {
                    break;
                }
                if (
                    child + 1 < this.indices.length
                    && this.values[child + 1] < this.values[child]
                ) {
                    child += 1;
                }
                if (this.values[child] >= lastValue) {
                    break;
                }
                this.indices[parent] = this.indices[child];
                this.values[parent] = this.values[child];
                parent = child;
            }
            this.indices[parent] = lastIndex;
            this.values[parent] = lastValue;
        }
        return result;
    }
}

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
];

/**
 * Static RTS navigation built from TMX collision and terrain-cost areas.
 * Flow fields are cached per destination cell and rebuilt only when requested.
 */
export class NavigationManager {
    readonly columns: number;
    readonly rows: number;
    readonly cellSize: number;
    readonly agentRadius: number;
    private readonly walkable: Uint8Array;
    private readonly terrainCost: Float32Array;
    private readonly flowCache = new Map<number, FlowField>();
    private readonly maxFlowCache: number;
    private readonly collisionElements: RuntimeMapElement[];
    private cacheTick = 0;

    constructor(private readonly stage: StageDefinition) {
        this.cellSize = stage.navigation.cellSize;
        this.agentRadius = stage.navigation.agentRadius;
        this.columns = Math.ceil(stage.map.world.width / this.cellSize);
        this.rows = Math.ceil(stage.map.world.height / this.cellSize);
        const cellCount = this.columns * this.rows;
        this.walkable = new Uint8Array(cellCount);
        this.terrainCost = new Float32Array(cellCount);
        this.maxFlowCache = stage.navigation.maxFlowCache;
        this.collisionElements = stage.map.elements.filter(
            (element) => element.collision,
        );
        this.buildStaticGrid();
    }

    get cellCount(): number {
        return this.walkable.length;
    }

    get walkableCellCount(): number {
        let count = 0;
        for (const value of this.walkable) {
            count += value;
        }
        return count;
    }

    get flowCacheSize(): number {
        return this.flowCache.size;
    }

    isPointWalkable(point: BattlePoint, radius = this.agentRadius): boolean {
        const world = this.stage.map.world;
        if (
            point.x - radius < world.minX
            || point.x + radius > world.maxX
            || point.y - radius < world.minY
            || point.y + radius > world.maxY
        ) {
            return false;
        }
        return !this.collisionElements.some((obstacle) => (
            Math.abs(point.x - obstacle.x) <= obstacle.width / 2 + radius
            && Math.abs(point.y - obstacle.y) <= obstacle.height / 2 + radius
        ));
    }

    lineWalkable(from: BattlePoint, to: BattlePoint, radius = this.agentRadius): boolean {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        const steps = Math.max(1, Math.ceil(distance / Math.max(4, this.cellSize * 0.35)));
        for (let step = 0; step <= steps; step += 1) {
            const t = step / steps;
            if (!this.isPointWalkable({
                x: from.x + (to.x - from.x) * t,
                y: from.y + (to.y - from.y) * t,
            }, radius)) {
                return false;
            }
        }
        return true;
    }

    directionTo(
        from: BattlePoint,
        target: BattlePoint,
        radius = this.agentRadius,
    ): BattlePoint | null {
        const directDistance = Math.hypot(target.x - from.x, target.y - from.y);
        const direct = this.lineWalkable(from, target, radius);
        if (direct && directDistance <= this.cellSize * 1.5) {
            return normalize(target.x - from.x, target.y - from.y);
        }
        const targetCell = this.nearestWalkableCell(target, radius);
        const sourceCell = this.cellIndexAt(from);
        if (targetCell < 0 || sourceCell < 0) {
            return null;
        }
        const field = this.getFlowField(targetCell);
        const best = this.bestNeighbor(field, sourceCell);
        if (!best) {
            return direct ? normalize(target.x - from.x, target.y - from.y) : null;
        }
        const next = this.cellCenter(best);
        return normalize(next.x - from.x, next.y - from.y);
    }

    moveTowards(
        point: BattlePoint,
        target: BattlePoint,
        distance: number,
        radius = this.agentRadius,
    ): boolean {
        const direction = this.directionTo(point, target, radius);
        if (!direction || (direction.x === 0 && direction.y === 0)) {
            return false;
        }
        return this.moveByDirection(point, direction.x, direction.y, distance, radius);
    }

    moveByDirection(
        point: BattlePoint,
        directionX: number,
        directionY: number,
        distance: number,
        radius = this.agentRadius,
    ): boolean {
        const direction = normalize(directionX, directionY);
        if (direction.x === 0 && direction.y === 0) {
            return false;
        }
        const candidates: BattlePoint[] = [
            {
                x: point.x + direction.x * distance,
                y: point.y + direction.y * distance,
            },
            {
                x: point.x + direction.x * distance,
                y: point.y,
            },
            {
                x: point.x,
                y: point.y + direction.y * distance,
            },
            {
                x: point.x + direction.x * distance * 0.45,
                y: point.y + direction.y * distance * 0.45,
            },
        ];
        for (const candidate of candidates) {
            if (this.isPointWalkable(candidate, radius)) {
                point.x = candidate.x;
                point.y = candidate.y;
                return true;
            }
        }
        return false;
    }

    nearestWalkablePoint(point: BattlePoint, radius = this.agentRadius): BattlePoint | null {
        const cell = this.nearestWalkableCell(point, radius);
        if (cell < 0) {
            return null;
        }
        return this.cellCenter(cell);
    }

    private buildStaticGrid(): void {
        for (let row = 0; row < this.rows; row += 1) {
            for (let column = 0; column < this.columns; column += 1) {
                const index = row * this.columns + column;
                const center = this.cellCenter(index);
                let cost = this.stage.navigation.defaultCost;
                for (const area of this.stage.map.terrainAreas) {
                    if (pointInPolygon(center, area.points)) {
                        cost = area.cost;
                    }
                }
                this.terrainCost[index] = cost;
                this.walkable[index] = this.isPointWalkable(center) ? 1 : 0;
            }
        }
    }

    private getFlowField(targetCell: number): FlowField {
        this.cacheTick += 1;
        const cached = this.flowCache.get(targetCell);
        if (cached) {
            cached.lastUsed = this.cacheTick;
            return cached;
        }
        const integration = new Float64Array(this.walkable.length);
        integration.fill(Number.POSITIVE_INFINITY);
        integration[targetCell] = 0;
        const heap = new MinHeap();
        heap.push(targetCell, 0);
        while (heap.size > 0) {
            const current = heap.pop();
            if (!current || current.value > integration[current.index]) {
                continue;
            }
            for (const [dc, dr] of DIRECTIONS) {
                const column = current.index % this.columns + dc;
                const row = Math.floor(current.index / this.columns) + dr;
                if (column < 0 || column >= this.columns || row < 0 || row >= this.rows) {
                    continue;
                }
                const neighbor = row * this.columns + column;
                if (!this.walkable[neighbor]) {
                    continue;
                }
                if (
                    dc !== 0
                    && dr !== 0
                    && (
                        !this.walkable[row * this.columns + current.index % this.columns]
                        || !this.walkable[Math.floor(current.index / this.columns)
                            * this.columns + column]
                    )
                ) {
                    continue;
                }
                const diagonal = dc !== 0 && dr !== 0;
                const stepCost = this.terrainCost[neighbor]
                    * this.cellSize
                    * (diagonal ? Math.SQRT2 : 1);
                const candidate = current.value + stepCost;
                if (candidate + 1e-6 < integration[neighbor]) {
                    integration[neighbor] = candidate;
                    heap.push(neighbor, candidate);
                }
            }
        }
        const field = {
            targetCell,
            integration,
            lastUsed: this.cacheTick,
        };
        if (this.flowCache.size >= this.maxFlowCache) {
            let oldestCell = -1;
            let oldestTick = Number.POSITIVE_INFINITY;
            for (const [cell, entry] of this.flowCache) {
                if (entry.lastUsed < oldestTick) {
                    oldestTick = entry.lastUsed;
                    oldestCell = cell;
                }
            }
            if (oldestCell >= 0) {
                this.flowCache.delete(oldestCell);
            }
        }
        this.flowCache.set(targetCell, field);
        return field;
    }

    private bestNeighbor(field: FlowField, cell: number): number | null {
        if (!this.walkable[cell]) {
            return null;
        }
        if (cell === field.targetCell) {
            return cell;
        }
        const column = cell % this.columns;
        const row = Math.floor(cell / this.columns);
        let bestCell: number | null = null;
        let bestCost = field.integration[cell];
        for (const [dc, dr] of DIRECTIONS) {
            const nextColumn = column + dc;
            const nextRow = row + dr;
            if (
                nextColumn < 0
                || nextColumn >= this.columns
                || nextRow < 0
                || nextRow >= this.rows
            ) {
                continue;
            }
            const next = nextRow * this.columns + nextColumn;
            if (!Number.isFinite(field.integration[next])) {
                continue;
            }
            if (
                dc !== 0
                && dr !== 0
                && (
                    !this.walkable[row * this.columns + nextColumn]
                    || !this.walkable[nextRow * this.columns + column]
                )
            ) {
                continue;
            }
            if (field.integration[next] + 1e-6 < bestCost) {
                bestCost = field.integration[next];
                bestCell = next;
            }
        }
        return bestCell;
    }

    private nearestWalkableCell(
        point: BattlePoint,
        clearance = this.agentRadius,
    ): number {
        const initial = this.cellIndexAt(point);
        if (initial < 0) {
            return -1;
        }
        if (
            this.walkable[initial]
            && this.isPointWalkable(this.cellCenter(initial), clearance)
        ) {
            return initial;
        }
        const initialColumn = initial % this.columns;
        const initialRow = Math.floor(initial / this.columns);
        const maxRadius = Math.max(this.columns, this.rows);
        for (let radius = 1; radius <= maxRadius; radius += 1) {
            for (let row = initialRow - radius; row <= initialRow + radius; row += 1) {
                for (let column = initialColumn - radius; column <= initialColumn + radius; column += 1) {
                    if (
                        column < 0
                        || column >= this.columns
                        || row < 0
                        || row >= this.rows
                        || Math.max(
                            Math.abs(column - initialColumn),
                            Math.abs(row - initialRow),
                        ) !== radius
                    ) {
                        continue;
                    }
                    const index = row * this.columns + column;
                    if (
                        this.walkable[index]
                        && this.isPointWalkable(this.cellCenter(index), clearance)
                    ) {
                        return index;
                    }
                }
            }
        }
        return -1;
    }

    private cellIndexAt(point: BattlePoint): number {
        const world = this.stage.map.world;
        if (
            point.x < world.minX
            || point.x >= world.maxX
            || point.y < world.minY
            || point.y >= world.maxY
        ) {
            return -1;
        }
        const column = Math.min(
            this.columns - 1,
            Math.floor((point.x - world.minX) / this.cellSize),
        );
        const row = Math.min(
            this.rows - 1,
            Math.floor((point.y - world.minY) / this.cellSize),
        );
        return row * this.columns + column;
    }

    private cellCenter(index: number): BattlePoint {
        const world = this.stage.map.world;
        const column = index % this.columns;
        const row = Math.floor(index / this.columns);
        return {
            x: world.minX + (column + 0.5) * this.cellSize,
            y: world.minY + (row + 0.5) * this.cellSize,
        };
    }
}

function normalize(x: number, y: number): BattlePoint {
    const length = Math.hypot(x, y);
    if (length <= 1e-6) {
        return { x: 0, y: 0 };
    }
    return { x: x / length, y: y / length };
}

function pointInPolygon(point: BattlePoint, polygon: readonly BattlePoint[]): boolean {
    let inside = false;
    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
        const currentPoint = polygon[index];
        const previousPoint = polygon[previous];
        const intersects = (currentPoint.y > point.y) !== (previousPoint.y > point.y)
            && point.x < (
                (previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)
                / (previousPoint.y - currentPoint.y)
                + currentPoint.x
            );
        if (intersects) {
            inside = !inside;
        }
    }
    return inside;
}
