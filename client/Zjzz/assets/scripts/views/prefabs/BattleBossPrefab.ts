import {
    _decorator,
    Component,
    Node,
    ProgressBar,
    Sprite,
} from 'cc';
import { AnimationCatalogManager } from '../../managers/AnimationCatalogManager';
import { TrimmedSpriteLayout } from './TrimmedSpriteLayout';

const { ccclass, property } = _decorator;

/**
 * 独立精英 Boss 预制体。Boss 不复用玩家主机甲模块层级。
 */
@ccclass('BattleBossPrefab')
export class BattleBossPrefab extends Component {
    @property(Sprite)
    bodySprite: Sprite | null = null;

    @property(Node)
    bodyNode: Node | null = null;

    @property(ProgressBar)
    healthBar: ProgressBar | null = null;

    private readonly trimmedLayout = new TrimmedSpriteLayout();
    private layoutApplied = false;

    setFacing(radians: number): void {
        if (!this.layoutApplied) {
            this.layoutApplied = true;
            this.trimmedLayout.apply(
                this.bodySprite,
                AnimationCatalogManager.active.textureLayout(
                    'hero',
                    'chiyan_enemy1_boss_0',
                ),
            );
        }
        const facing = Math.cos(radians) < -0.001 ? -1 : 1;
        this.bodyNode?.setScale(facing, 1, 1);
    }

    setHealth(ratio: number): void {
        if (this.healthBar) {
            this.healthBar.progress = Math.max(0, Math.min(1, ratio));
        }
    }
}
