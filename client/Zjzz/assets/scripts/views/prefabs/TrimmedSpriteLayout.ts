import {
    Node,
    Sprite,
    UITransform,
} from 'cc';
import { TextureFrameLayout } from '../../managers/AnimationCatalogManager';

interface SpriteBaseline {
    width: number;
    height: number;
    x: number;
    y: number;
    z: number;
}

/**
 * 将透明裁切框还原为原始逻辑画布中的尺寸与偏移。
 */
export class TrimmedSpriteLayout {
    private readonly baselines = new Map<Node, SpriteBaseline>();

    apply(sprite: Sprite | null, layout: TextureFrameLayout | null): void {
        if (!sprite || !layout) {
            return;
        }
        const node = sprite.node;
        const transform = node.getComponent(UITransform);
        if (!transform) {
            return;
        }
        let baseline = this.baselines.get(node);
        if (!baseline) {
            baseline = {
                width: transform.contentSize.width,
                height: transform.contentSize.height,
                x: node.position.x,
                y: node.position.y,
                z: node.position.z,
            };
            this.baselines.set(node, baseline);
        }
        const scaleX = baseline.width / layout.sourceWidth;
        const scaleY = baseline.height / layout.sourceHeight;
        transform.setContentSize(
            layout.width * scaleX,
            layout.height * scaleY,
        );
        node.setPosition(
            baseline.x + layout.offsetX * scaleX,
            baseline.y + layout.offsetY * scaleY,
            baseline.z,
        );
    }
}
