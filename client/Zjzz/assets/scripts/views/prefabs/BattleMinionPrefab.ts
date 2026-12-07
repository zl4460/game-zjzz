import {
    _decorator,
    Color,
    Component,
    Node,
    ProgressBar,
    Sprite,
    SpriteFrame,
} from 'cc';
import { AnimationCatalogManager } from '../../managers/AnimationCatalogManager';
import {
    BattleFaction,
    BattleRole,
} from '../../models/BattleUnitModel';
import { TrimmedSpriteLayout } from './TrimmedSpriteLayout';

const { ccclass, property } = _decorator;

/**
 * 小兵预制体的外观绑定组件。
 * 兵种和阵营只改变颜色、缩放及之后配置的 SpriteFrame。
 */
@ccclass('BattleMinionPrefab')
export class BattleMinionPrefab extends Component {
    @property(Sprite)
    bodySprite: Sprite | null = null;

    @property(Sprite)
    weaponSprite: Sprite | null = null;

    @property(SpriteFrame)
    playerMeleeFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerRangedFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerTankFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerAssaultFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerCannonFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerMissileFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerLaserFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyMeleeFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyRangedFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyTankFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyAssaultFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyCannonFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyMissileFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyLaserFrame: SpriteFrame | null = null;

    @property(Node)
    bodyNode: Node | null = null;

    @property(Node)
    weaponPivot: Node | null = null;

    @property(ProgressBar)
    healthBar: ProgressBar | null = null;

    private roleScale = 1;
    private readonly trimmedLayout = new TrimmedSpriteLayout();

    setSpriteFrames(body?: SpriteFrame, weapon?: SpriteFrame): void {
        if (body && this.bodySprite) {
            this.bodySprite.spriteFrame = body;
        }
        if (weapon && this.weaponSprite) {
            this.weaponSprite.spriteFrame = weapon;
        }
    }

    setFactionAndRole(faction: BattleFaction, role: BattleRole): void {
        const player = faction === 'PLAYER';
        const frame = player
            ? role === 'ASSAULT'
                ? this.playerAssaultFrame ?? this.playerMeleeFrame
                : role === 'CANNON'
                    ? this.playerCannonFrame ?? this.playerTankFrame
                    : role === 'MISSILE'
                        ? this.playerMissileFrame ?? this.playerRangedFrame
                        : this.playerLaserFrame ?? this.playerRangedFrame
            : role === 'ASSAULT'
                ? this.enemyAssaultFrame ?? this.enemyMeleeFrame
                : role === 'CANNON'
                    ? this.enemyCannonFrame ?? this.enemyTankFrame
                    : role === 'MISSILE'
                        ? this.enemyMissileFrame ?? this.enemyRangedFrame
                        : this.enemyLaserFrame ?? this.enemyRangedFrame;
        if (this.bodySprite) {
            if (frame) {
                this.bodySprite.spriteFrame = frame;
                this.bodySprite.color = new Color(255, 255, 255, 255);
            } else {
                this.bodySprite.color = player
                    ? new Color(75, 151, 219, 255)
                    : new Color(205, 91, 70, 255);
            }
        }
        if (this.weaponSprite) {
            this.weaponSprite.color = role === 'ASSAULT'
                ? new Color(237, 194, 90, 255)
                : role === 'LASER'
                    ? new Color(132, 214, 235, 255)
                    : role === 'MISSILE'
                        ? new Color(187, 160, 224, 255)
                        : new Color(237, 147, 82, 255);
        }
        this.roleScale = role === 'CANNON'
            ? 1.08
            : role === 'ASSAULT'
                ? 0.9
                : 1;
        this.bodyNode?.setScale(this.roleScale, this.roleScale, 1);
        const shadow = this.node.getChildByName('Shadow');
        if (shadow) {
            shadow.active = false;
        }
        if (this.healthBar) {
            this.healthBar.node.active = false;
        }
        const roleKey = role === 'ASSAULT'
            ? 'tuji'
            : role === 'CANNON'
                ? 'zhongpao'
                : role === 'MISSILE'
                    ? 'daodan'
                    : 'jiguang';
        const factionKey = player ? 'enemy0' : 'enemy1';
        this.trimmedLayout.apply(
            this.bodySprite,
            AnimationCatalogManager.active.textureLayout(
                'soldier',
                `${roleKey}_${factionKey}`,
            ),
        );
    }

    setFacing(radians: number): void {
        const facing = Math.cos(radians) < -0.001 ? -1 : 1;
        this.bodyNode?.setScale(this.roleScale * facing, this.roleScale, 1);
        if (this.weaponPivot) {
            this.weaponPivot.angle = radians * 180 / Math.PI;
        }
    }

    setHealth(ratio: number): void {
        if (this.healthBar) {
            this.healthBar.progress = Math.max(0, Math.min(1, ratio));
        }
    }
}
