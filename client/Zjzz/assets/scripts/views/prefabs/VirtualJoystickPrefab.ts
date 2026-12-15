import {
    _decorator,
    Component,
    EventTouch,
    Node,
    UITransform,
    view,
} from 'cc';
import { DynamicJoystickModel } from '../../utils/DynamicJoystickModel';

const { ccclass, property } = _decorator;

/**
 * 动态虚拟摇杆视觉组件。触摸起点固定手势中心，松手后整体隐藏。
 */
@ccclass('VirtualJoystickPrefab')
export class VirtualJoystickPrefab extends Component {
    @property(Node)
    thumb: Node | null = null;

    @property
    radius = 80;

    @property
    deadZone = 7;

    private readonly model = new DynamicJoystickModel();
    private captureNode: Node | null = null;
    private visualTransform: UITransform | null = null;

    bindInput(captureNode: Node): void {
        this.unbindInput();
        this.captureNode = captureNode;
        this.visualTransform = this.node.getComponent(UITransform);
        captureNode.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        captureNode.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        captureNode.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        captureNode.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        this.hide();
    }

    onDestroy(): void {
        this.unbindInput();
    }

    getDirection(): Readonly<{ x: number; y: number }> {
        return this.model.direction;
    }

    isActive(): boolean {
        return this.node.active && this.model.touchId !== null;
    }

    reset(): void {
        this.model.cancel();
        this.hide();
    }

    private onTouchStart(event: EventTouch): void {
        if (this.model.touchId !== null) {
            return;
        }
        const center = this.toLocal(event);
        if (!center) {
            return;
        }
        const clamped = this.clampCenter(center);
        this.node.active = true;
        this.node.setPosition(clamped.x, clamped.y, 0);
        this.model.begin(event.getID(), clamped);
        this.syncThumb();
    }

    private onTouchMove(event: EventTouch): void {
        const point = this.toLocal(event);
        if (!point) {
            return;
        }
        if (this.model.move(
            event.getID(),
            point,
            this.radius,
            this.deadZone,
        )) {
            this.syncThumb();
        }
    }

    private onTouchEnd(event: EventTouch): void {
        if (this.model.end(event.getID())) {
            this.hide();
        }
    }

    private syncThumb(): void {
        this.thumb?.setPosition(
            this.model.thumb.x,
            this.model.thumb.y,
            0,
        );
    }

    private hide(): void {
        this.syncThumb();
        this.node.active = false;
    }

    private toLocal(event: EventTouch): { x: number; y: number } | null {
        const location = event.getUILocation();
        const visible = view.getVisibleSize();
        return {
            x: location.x - visible.width / 2,
            y: location.y - visible.height / 2,
        };
    }

    private clampCenter(point: { x: number; y: number }): {
        x: number;
        y: number;
    } {
        const visible = view.getVisibleSize();
        const visualRadius = Math.max(
            this.radius,
            (this.visualTransform?.width ?? this.radius * 2) / 2,
        );
        const halfWidth = visible.width / 2;
        const halfHeight = visible.height / 2;
        return {
            x: Math.max(
                -halfWidth + visualRadius,
                Math.min(halfWidth - visualRadius, point.x),
            ),
            y: Math.max(
                -halfHeight + visualRadius,
                Math.min(halfHeight - visualRadius, point.y),
            ),
        };
    }

    private unbindInput(): void {
        const captureNode = this.captureNode;
        this.captureNode = null;
        if (!captureNode?.isValid) {
            return;
        }
        captureNode.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        captureNode.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        captureNode.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        captureNode.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }
}
