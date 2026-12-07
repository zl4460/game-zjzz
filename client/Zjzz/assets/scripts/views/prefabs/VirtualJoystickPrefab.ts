import {
    _decorator,
    Component,
    EventTouch,
    Node,
    UITransform,
    Vec2,
    Vec3,
} from 'cc';

const { ccclass, property } = _decorator;

/**
 * 半浮动虚拟摇杆预制体组件。
 * 只输出二维方向，不直接修改战斗模型。
 */
@ccclass('VirtualJoystickPrefab')
export class VirtualJoystickPrefab extends Component {
    @property(Node)
    thumb: Node | null = null;

    @property
    radius = 80;

    private readonly direction = new Vec2();
    private transform: UITransform | null = null;
    private touchId: number | null = null;

    onLoad(): void {
        this.transform = this.node.getComponent(UITransform);
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    onDestroy(): void {
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    getDirection(): Vec2 {
        return this.direction;
    }

    private onTouchStart(event: EventTouch): void {
        this.touchId = event.getID();
        this.updateTouch(event);
    }

    private onTouchMove(event: EventTouch): void {
        if (event.getID() === this.touchId) {
            this.updateTouch(event);
        }
    }

    private onTouchEnd(event: EventTouch): void {
        if (event.getID() !== this.touchId) {
            return;
        }
        this.touchId = null;
        this.direction.set(0, 0);
        this.thumb?.setPosition(0, 0, 0);
    }

    private updateTouch(event: EventTouch): void {
        if (!this.transform) {
            return;
        }
        const location = event.getUILocation();
        const local = this.transform.convertToNodeSpaceAR(
            new Vec3(location.x, location.y, 0),
        );
        const length = Math.hypot(local.x, local.y);
        const scale = length > this.radius ? this.radius / length : 1;
        const x = local.x * scale;
        const y = local.y * scale;
        this.thumb?.setPosition(x, y, 0);
        if (length < 8) {
            this.direction.set(0, 0);
            return;
        }
        this.direction.set(x / this.radius, y / this.radius);
    }
}
