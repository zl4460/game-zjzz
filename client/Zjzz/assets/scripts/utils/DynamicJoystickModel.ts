export interface JoystickPoint {
    x: number;
    y: number;
}

/**
 * Pure state for a floating joystick. The touch origin remains fixed for the
 * whole gesture while the visual thumb follows the relative drag vector.
 */
export class DynamicJoystickModel {
    readonly center = { x: 0, y: 0 };
    readonly thumb = { x: 0, y: 0 };
    readonly direction = { x: 0, y: 0 };
    touchId: number | null = null;

    begin(touchId: number, center: JoystickPoint): void {
        this.touchId = touchId;
        this.center.x = center.x;
        this.center.y = center.y;
        this.resetAxis();
    }

    move(
        touchId: number,
        point: JoystickPoint,
        radius: number,
        deadZone: number,
    ): boolean {
        if (touchId !== this.touchId) {
            return false;
        }
        const dx = point.x - this.center.x;
        const dy = point.y - this.center.y;
        const distance = Math.hypot(dx, dy);
        const scale = distance > radius && distance > 0
            ? radius / distance
            : 1;
        this.thumb.x = dx * scale;
        this.thumb.y = dy * scale;
        if (distance < deadZone || radius <= 0) {
            this.direction.x = 0;
            this.direction.y = 0;
            return true;
        }
        this.direction.x = this.thumb.x / radius;
        this.direction.y = this.thumb.y / radius;
        return true;
    }

    end(touchId: number): boolean {
        if (touchId !== this.touchId) {
            return false;
        }
        this.touchId = null;
        this.resetAxis();
        return true;
    }

    cancel(): void {
        this.touchId = null;
        this.resetAxis();
    }

    private resetAxis(): void {
        this.thumb.x = 0;
        this.thumb.y = 0;
        this.direction.x = 0;
        this.direction.y = 0;
    }
}
