import {
    Color,
    Node,
    Sprite,
    SpriteFrame,
    UITransform,
} from 'cc';
import { BattleProjectileModel } from '../models/BattleProjectileModel';
import { WeaponCatalog } from '../managers/WeaponCatalog';
import {
    FactionSpriteFrameMap,
    WeaponFrameMap,
} from './prefabs/WeaponVisualFrames';

interface BeamOverlay {
    node: Node;
    sprite: Sprite;
    transform: UITransform;
}

/**
 * 激光使用多层表现：裁边原图负责外辉光，宽光晕负责虚边，
 * 共享白条负责实体光核。
 */
export class ProjectileView {
    readonly node: Node;
    private readonly sprite: Sprite | null;
    private readonly transform: UITransform | null;
    private readonly glowTransform: UITransform | null;
    private readonly halo: BeamOverlay;
    private readonly core: BeamOverlay;
    private readonly sourceCap: BeamOverlay;
    private readonly impactCap: BeamOverlay;
    private readonly coreFrame: SpriteFrame | null;
    private readonly effectFrames: FactionSpriteFrameMap;

    constructor(
        node: Node,
        projectile: BattleProjectileModel,
        private readonly frames: WeaponFrameMap,
        coreFrame: SpriteFrame | null,
        effectFrames: FactionSpriteFrameMap,
    ) {
        this.node = node;
        this.coreFrame = coreFrame;
        this.effectFrames = effectFrames;
        const spriteNode = node.getChildByName('Sprite') ?? node;
        this.sprite = spriteNode.getComponent(Sprite);
        this.glowTransform = spriteNode.getComponent(UITransform);
        this.transform = spriteNode.getComponent(UITransform);
        if (this.sprite) {
            this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            const frame = this.frames[projectile.faction][projectile.kind];
            if (frame) {
                this.sprite.spriteFrame = frame;
            }
        }
        this.halo = this.getOrCreateOverlay('BeamHalo', null);
        this.core = this.getOrCreateOverlay('BeamCore', coreFrame);
        this.sourceCap = this.getOrCreateOverlay('BeamSourceCap', null);
        this.impactCap = this.getOrCreateOverlay('BeamImpactCap', null);
        this.sync(projectile);
    }

    sync(projectile: BattleProjectileModel): void {
        this.node.active = projectile.alive;
        const visual = WeaponCatalog.get(projectile.kind).visual;
        if (projectile.kind === 'LASER') {
            const dx = projectile.lastTargetPosition.x - projectile.origin.x;
            const dy = projectile.lastTargetPosition.y - projectile.origin.y;
            const beamLength = Math.hypot(dx, dy);
            const pulse = 0.94 + Math.sin(projectile.age * 46) * 0.06;
            this.node.setPosition(
                (projectile.origin.x + projectile.lastTargetPosition.x) / 2,
                (projectile.origin.y + projectile.lastTargetPosition.y) / 2,
                0,
            );
            this.node.angle = projectile.facingRadians * 180 / Math.PI;
            this.glowTransform?.setContentSize(
                Math.max(1, beamLength + 18),
                40 * pulse,
            );
            this.layoutOverlay(
                this.halo,
                Math.max(1, beamLength + 20),
                52 * pulse,
                0,
            );
            this.layoutOverlay(
                this.core,
                Math.max(1, beamLength),
                2.8 * pulse,
                0,
            );
            this.layoutOverlay(
                this.sourceCap,
                projectile.faction === 'PLAYER' ? 20 : 18,
                24,
                -beamLength / 2,
            );
            this.layoutOverlay(
                this.impactCap,
                26,
                30,
                beamLength / 2,
            );
            const capFrame = this.effectFrames[projectile.faction];
            if (capFrame) {
                this.halo.sprite.spriteFrame = capFrame;
                this.sourceCap.sprite.spriteFrame = capFrame;
                this.impactCap.sprite.spriteFrame = capFrame;
            }
            const factionColor = projectile.faction === 'PLAYER'
                ? visual.playerColor
                : visual.enemyColor;
            this.core.sprite.color = new Color(
                factionColor[0],
                factionColor[1],
                factionColor[2],
                205,
            );
            this.halo.sprite.color = new Color(
                factionColor[0],
                factionColor[1],
                factionColor[2],
                55,
            );
            this.sourceCap.sprite.color = new Color(
                factionColor[0],
                factionColor[1],
                factionColor[2],
                170,
            );
            this.impactCap.sprite.color = new Color(
                factionColor[0],
                factionColor[1],
                factionColor[2],
                220,
            );
        } else {
            this.halo.node.active = false;
            this.core.node.active = false;
            this.sourceCap.node.active = false;
            this.impactCap.node.active = false;
            this.node.setPosition(projectile.position.x, projectile.position.y, 0);
            this.node.angle = projectile.facingRadians * 180 / Math.PI;
            this.transform?.setContentSize(
                visual.projectileWidth,
                visual.projectileHeight,
            );
        }
        if (this.sprite) {
            const frame = this.frames[projectile.faction][projectile.kind];
            if (frame) {
                this.sprite.spriteFrame = frame;
                if (projectile.kind === 'LASER') {
                    const color = projectile.faction === 'PLAYER'
                        ? visual.playerColor
                        : visual.enemyColor;
                    this.sprite.color = new Color(
                        color[0],
                        color[1],
                        color[2],
                        190,
                    );
                } else {
                    this.sprite.color = new Color(255, 255, 255, 255);
                }
            } else {
                const color = projectile.faction === 'PLAYER'
                    ? visual.playerColor
                    : visual.enemyColor;
                this.sprite.color = new Color(...color);
            }
        }
    }

    private getOrCreateOverlay(name: string, frame: SpriteFrame | null): BeamOverlay {
        let node = this.node.getChildByName(name);
        if (!node) {
            node = new Node(name);
            node.layer = this.node.layer;
            node.parent = this.node;
        }
        let transform = node.getComponent(UITransform);
        if (!transform) {
            transform = node.addComponent(UITransform);
        }
        let sprite = node.getComponent(Sprite);
        if (!sprite) {
            sprite = node.addComponent(Sprite);
        }
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame ?? this.coreFrame;
        node.active = false;
        return { node, sprite, transform };
    }

    private layoutOverlay(
        overlay: BeamOverlay,
        width: number,
        height: number,
        x: number,
    ): void {
        overlay.node.active = true;
        overlay.node.setPosition(x, 0, 0);
        overlay.transform.setContentSize(width, height);
    }
}
