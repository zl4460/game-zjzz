import {
    Color,
    instantiate,
    Node,
    Prefab,
    Sprite,
    tween,
    Tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import { BattleEventModel } from '../models/BattleEventModel';
import { ObjectPool } from '../utils/ObjectPool';
import { WeaponCatalog } from '../managers/WeaponCatalog';
import {
    FactionSpriteFrameMap,
    WeaponFrameMap,
} from './prefabs/WeaponVisualFrames';

interface EffectItem {
    node: Node;
    opacity: UIOpacity;
    sprite: Sprite | null;
    transform: UITransform | null;
}

/**
 * 炮口焰、命中闪光和死亡爆点。
 * 所有表现复用同一张辉光 Sprite，节点通过对象池循环使用。
 */
export class BattleEffectView {
    private readonly pool: ObjectPool<EffectItem>;
    private readonly active = new Set<EffectItem>();

    constructor(
        private readonly parent: Node,
        private readonly prefab: Prefab,
        private readonly frames: WeaponFrameMap,
        private readonly fallbackFrames: WeaponFrameMap,
        private readonly trailFrames: FactionSpriteFrameMap,
    ) {
        this.pool = new ObjectPool(
            () => this.createItem(),
            192,
            (item) => item.node.destroy(),
        );
        this.pool.prewarm(64);
    }

    get activeCount(): number {
        return this.active.size;
    }

    get freeCount(): number {
        return this.pool.size;
    }

    spawn(event: BattleEventModel): void {
        const item = this.pool.acquire() ?? this.createItem();
        Tween.stopAllByTarget(item.node);
        Tween.stopAllByTarget(item.opacity);
        this.active.add(item);
        item.node.active = true;
        item.node.setPosition(event.position.x, event.position.y, 0);
        item.opacity.opacity = 255;
        const trail = event.type === 'TRAIL';
        const sustain = event.type === 'HEAL' || event.type === 'SHIELD';
        const initialScale = trail ? 0.42 : sustain ? 0.65 : 0.55;
        item.node.setScale(initialScale, initialScale, 1);
        const visual = WeaponCatalog.get(event.weaponKind ?? 'BULLET').visual;
        item.transform?.setContentSize(
            trail ? 26 : sustain ? 58 : 48,
            trail ? 26 : sustain ? 58 : 64,
        );
        if (item.sprite) {
            const kind = event.weaponKind ?? 'BULLET';
            const frame = trail
                ? this.trailFrames[event.faction]
                : this.frames[event.faction][kind]
                    ?? this.fallbackFrames[event.faction][kind];
            if (frame) {
                item.sprite.spriteFrame = frame;
            }
            if (trail) {
                item.sprite.color = new Color(176, 166, 150, 155);
            } else if (event.type === 'HEAL') {
                item.sprite.color = new Color(112, 238, 170, 255);
            } else if (event.type === 'SHIELD') {
                item.sprite.color = new Color(104, 222, 255, 255);
            } else if (event.type === 'DEATH') {
                item.sprite.color = new Color(255, 88, 50, 255);
            } else if (frame) {
                item.sprite.color = new Color(255, 255, 255, 255);
            } else {
                const color = event.faction === 'PLAYER'
                    ? visual.playerColor
                    : visual.enemyColor;
                item.sprite.color = new Color(...color);
            }
        }
        const targetScale = trail
            ? 1
            : sustain
                ? 1.35
                : event.type === 'DEATH'
                    ? visual.deathScale
                    : event.type === 'HIT'
                        ? visual.hitScale
                        : visual.muzzleScale;
        const duration = trail ? 0.55 : sustain ? 0.42 : 0.22;
        tween(item.node)
            .parallel(
                tween().to(duration, {
                    scale: new Vec3(targetScale, targetScale, 1),
                }),
                tween(item.opacity).to(duration, { opacity: 0 }),
            )
            .call(() => {
                item.node.active = false;
                this.active.delete(item);
                this.pool.release(item);
            })
            .start();
    }

    reset(): void {
        for (const item of this.active) {
            Tween.stopAllByTarget(item.node);
            Tween.stopAllByTarget(item.opacity);
            item.node.active = false;
            this.pool.release(item);
        }
        this.active.clear();
    }

    private createItem(): EffectItem {
        const node = instantiate(this.prefab);
        node.layer = this.parent.layer;
        node.parent = this.parent;
        node.active = false;
        const opacity = node.getComponent(UIOpacity) ?? node.addComponent(UIOpacity);
        const glow = node.getChildByName('Glow') ?? node;
        const sprite = glow.getComponent(Sprite);
        if (sprite) {
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        }
        return {
            node,
            opacity,
            sprite,
            transform: glow.getComponent(UITransform),
        };
    }
}
