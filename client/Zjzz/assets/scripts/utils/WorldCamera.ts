import { BattlePoint } from '../models/BattleUnitModel';

export interface WorldCameraBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

export function cameraCenter(
    focus: BattlePoint,
    bounds: WorldCameraBounds,
    viewportWidth: number,
    viewportHeight: number,
): BattlePoint {
    return {
        x: clampCameraAxis(
            focus.x,
            bounds.minX,
            bounds.maxX,
            viewportWidth,
        ),
        y: clampCameraAxis(
            focus.y,
            bounds.minY,
            bounds.maxY,
            viewportHeight,
        ),
    };
}

export function worldOffsetForCamera(center: BattlePoint): BattlePoint {
    return { x: -center.x, y: -center.y };
}

function clampCameraAxis(
    value: number,
    minimum: number,
    maximum: number,
    viewportSize: number,
): number {
    const half = viewportSize / 2;
    if (maximum - minimum <= viewportSize) {
        return (minimum + maximum) / 2;
    }
    return Math.max(minimum + half, Math.min(maximum - half, value));
}
