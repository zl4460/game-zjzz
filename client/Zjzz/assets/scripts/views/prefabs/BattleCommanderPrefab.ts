import {
    _decorator,
    Color,
    Component,
    Node,
    ProgressBar,
    Sprite,
    SpriteFrame,
    UITransform,
} from 'cc';
import { AnimationCatalogManager } from '../../managers/AnimationCatalogManager';
import {
    BattleFaction,
    BattlePoint,
} from '../../models/BattleUnitModel';
import { BlueprintSelection } from '../../models/BlueprintModel';
import { GrowthSlot } from '../../models/PartGrowthModel';
import { PartAssemblyView } from '../PartAssemblyView';
import { PartAssemblyRenderModule } from '../PartAssemblyView';
import { loadPartSprite } from '../../managers/PartSpriteManager';
import { TrimmedSpriteLayout } from './TrimmedSpriteLayout';

const { ccclass, property } = _decorator;
const MODULE_CANVAS_SCALE = 64 / 512;

/**
 * 主机甲预制体的模块绑定组件。
 * 六个模块各自保留 Sprite 引用，后续只替换对应 SpriteFrame。
 */
@ccclass('BattleCommanderPrefab')
export class BattleCommanderPrefab extends Component {
    @property(Sprite)
    lowerSprite: Sprite | null = null;

    @property(Sprite)
    upperSprite: Sprite | null = null;

    @property(Sprite)
    coreSprite: Sprite | null = null;

    @property(Sprite)
    primarySprite: Sprite | null = null;

    @property(Sprite)
    secondarySprite: Sprite | null = null;

    @property(Sprite)
    auxSprite: Sprite | null = null;

    @property(SpriteFrame)
    playerLowerFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerUpperFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerCoreFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerPrimaryFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerSecondaryFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    playerAuxFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyLowerFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyUpperFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyCoreFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyPrimaryFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemySecondaryFrame: SpriteFrame | null = null;

    @property(SpriteFrame)
    enemyAuxFrame: SpriteFrame | null = null;

    @property(Node)
    primaryPivot: Node | null = null;

    @property(Node)
    secondaryPivot: Node | null = null;

    @property(ProgressBar)
    healthBar: ProgressBar | null = null;

    private facing = 1;
    private currentFaction: BattleFaction = 'PLAYER';
    private appearanceRevision = 0;
    private fallbackVariant: 'enemy0' | 'enemy1' = 'enemy0';
    private upperAppearanceScale = 1;
    private lowerAppearanceScale = 1;
    private readonly partAssemblyView = new PartAssemblyView();
    private readonly trimmedLayout = new TrimmedSpriteLayout();
    private readonly moduleCenters = new Map<Node, BattlePoint>();
    private readonly weaponPivotCenters = new Map<Node, BattlePoint>();

    setModuleFrames(frames: {
        lower?: SpriteFrame;
        upper?: SpriteFrame;
        core?: SpriteFrame;
        primary?: SpriteFrame;
        secondary?: SpriteFrame;
        aux?: SpriteFrame;
    }): void {
        if (frames.lower && this.lowerSprite) {
            this.lowerSprite.spriteFrame = frames.lower;
        }
        if (frames.upper && this.upperSprite) {
            this.upperSprite.spriteFrame = frames.upper;
        }
        if (frames.core && this.coreSprite) {
            this.coreSprite.spriteFrame = frames.core;
        }
        if (frames.primary && this.primarySprite) {
            this.primarySprite.spriteFrame = frames.primary;
        }
        if (frames.secondary && this.secondarySprite) {
            this.secondarySprite.spriteFrame = frames.secondary;
        }
        if (frames.aux && this.auxSprite) {
            this.auxSprite.spriteFrame = frames.aux;
        }
    }

    setFaction(faction: BattleFaction): void {
        const player = faction === 'PLAYER';
        this.currentFaction = faction;
        this.appearanceRevision++;
        this.fallbackVariant = player ? 'enemy0' : 'enemy1';
        this.setModuleFrames(player
            ? {
                lower: this.playerLowerFrame ?? undefined,
                upper: this.playerUpperFrame ?? undefined,
                core: this.playerCoreFrame ?? undefined,
                primary: this.playerPrimaryFrame ?? undefined,
                secondary: this.playerSecondaryFrame ?? undefined,
                aux: this.playerAuxFrame ?? undefined,
            }
            : {
                lower: this.enemyLowerFrame ?? undefined,
                upper: this.enemyUpperFrame ?? undefined,
                core: this.enemyCoreFrame ?? undefined,
                primary: this.enemyPrimaryFrame ?? undefined,
                secondary: this.enemySecondaryFrame ?? undefined,
                aux: this.enemyAuxFrame ?? undefined,
            });
        this.applyTrimmedLayouts(faction);

        const primary = player
            ? new Color(255, 255, 255, 255)
            : new Color(255, 226, 218, 255);
        const secondary = player
            ? new Color(255, 255, 255, 255)
            : new Color(255, 238, 228, 255);
        if (this.lowerSprite) {
            this.lowerSprite.color = primary;
        }
        if (this.upperSprite) {
            this.upperSprite.color = primary;
        }
        if (this.coreSprite) {
            this.coreSprite.color = secondary;
        }
        if (this.primarySprite) {
            this.primarySprite.color = secondary;
        }
        if (this.secondarySprite) {
            this.secondarySprite.color = secondary;
        }
        if (this.auxSprite) {
            this.auxSprite.color = primary;
        }
    }

    setFacing(radians: number): void {
        const angle = radians * 180 / Math.PI;
        this.facing = Math.cos(radians) < -0.001 ? -1 : 1;
        this.applyModuleScales();
        if (this.primaryPivot) {
            this.primaryPivot.angle = angle;
        }
        if (this.secondaryPivot) {
            this.secondaryPivot.angle = angle;
        }
    }

    applyPartAppearance(selection: BlueprintSelection): void {
        this.appearanceRevision++;
        const plan = this.partAssemblyView.resolve(
            selection,
            this.facing < 0 ? -1 : 1,
            this.fallbackVariant,
        );
        this.applyPartAssemblyOrder(plan.modules);
        const allReady = plan.modules.every((module) => !module.usesFallback);
        this.lowerSprite && (this.lowerSprite.color = selection.lower === 'lower-hover'
            ? new Color(105, 218, 240, 255)
            : new Color(174, 190, 201, 255));
        this.upperSprite && (this.upperSprite.color = selection.upper === 'upper-heavy'
            ? new Color(184, 195, 205, 255)
            : new Color(221, 235, 242, 255));
        this.coreSprite && (this.coreSprite.color = selection.core === 'core-r2'
            ? new Color(255, 183, 73, 255)
            : new Color(110, 232, 255, 255));
        this.primarySprite && (this.primarySprite.color = selection.primaryWeapon === 'weapon-cannon'
            ? new Color(255, 208, 118, 255)
            : new Color(134, 226, 250, 255));
        this.secondarySprite && (this.secondarySprite.color = new Color(196, 169, 242, 255));
        this.auxSprite && (this.auxSprite.color = selection.aux === 'aux-repair'
            ? new Color(130, 228, 180, 255)
            : new Color(190, 205, 214, 255));
        this.upperAppearanceScale = allReady
            ? 1
            : selection.upper === 'upper-heavy' ? 1.06 : 0.97;
        this.lowerAppearanceScale = allReady
            ? 1
            : selection.lower === 'lower-hover' ? 0.94 : 1;
        this.applyModuleScales();
        const revision = this.appearanceRevision;
        const faction = this.currentFaction;
        for (const module of plan.modules) {
            if (module.usesFallback) {
                continue;
            }
            loadPartSprite(module.partId, (frame) => {
                if (
                    frame
                    && revision === this.appearanceRevision
                    && faction === this.currentFaction
                ) {
                    this.applyReadyPartSprite(module, frame);
                }
            });
        }
    }

    private applyPartAssemblyOrder(
        modules: readonly PartAssemblyRenderModule[],
    ): void {
        const nodes: Record<GrowthSlot, Node | null> = {
            lower: this.lowerSprite?.node ?? null,
            upper: this.upperSprite?.node ?? null,
            core: this.coreSprite?.node ?? null,
            primaryWeapon: this.primaryPivot,
            secondaryWeapon: this.secondaryPivot,
            aux: this.auxSprite?.node ?? null,
        };
        for (const module of modules) {
            nodes[module.slot]?.setSiblingIndex(module.zIndex / 10);
        }
    }

    private applyReadyPartSprite(
        module: PartAssemblyRenderModule,
        frame: SpriteFrame,
    ): void {
        const sprite = this.spriteForSlot(module.slot);
        if (!sprite) {
            return;
        }
        const transform = sprite.node.getComponent(UITransform);
        if (transform) {
            transform.setContentSize(64, 64);
        }
        sprite.spriteFrame = frame;
        sprite.color = this.currentFaction === 'PLAYER'
            ? new Color(255, 255, 255, 255)
            : new Color(255, 226, 218, 255);
        if (module.slot === 'primaryWeapon' || module.slot === 'secondaryWeapon') {
            const pivot = module.slot === 'primaryWeapon'
                ? this.primaryPivot
                : this.secondaryPivot;
            sprite.node.setPosition(0, 0, sprite.node.position.z);
            if (pivot) {
                this.weaponPivotCenters.set(pivot, {
                    x: module.mount.x * MODULE_CANVAS_SCALE,
                    y: module.mount.y * MODULE_CANVAS_SCALE,
                });
            }
        } else {
            this.moduleCenters.set(sprite.node, {
                x: module.mount.x * MODULE_CANVAS_SCALE,
                y: module.mount.y * MODULE_CANVAS_SCALE,
            });
        }
        this.applyModuleScales();
    }

    private spriteForSlot(slot: GrowthSlot): Sprite | null {
        switch (slot) {
            case 'lower':
                return this.lowerSprite;
            case 'upper':
                return this.upperSprite;
            case 'core':
                return this.coreSprite;
            case 'primaryWeapon':
                return this.primarySprite;
            case 'secondaryWeapon':
                return this.secondarySprite;
            default:
                return this.auxSprite;
        }
    }

    setHealth(ratio: number): void {
        if (this.healthBar) {
            this.healthBar.progress = Math.max(0, Math.min(1, ratio));
        }
    }

    private applyModuleScales(): void {
        for (const [node, center] of this.moduleCenters) {
            node.setPosition(this.facing * center.x, center.y, node.position.z);
        }
        for (const [node, center] of this.weaponPivotCenters) {
            node.setPosition(this.facing * center.x, center.y, node.position.z);
        }
        this.lowerSprite?.node.setScale(
            this.facing * this.lowerAppearanceScale,
            this.lowerAppearanceScale,
            1,
        );
        this.upperSprite?.node.setScale(
            this.facing * this.upperAppearanceScale,
            this.upperAppearanceScale,
            1,
        );
        this.coreSprite?.node.setScale(this.facing, 1, 1);
        this.auxSprite?.node.setScale(this.facing, 1, 1);
    }

    private applyTrimmedLayouts(faction: BattleFaction): void {
        const catalog = AnimationCatalogManager.active;
        const suffix = faction === 'PLAYER' ? 'enemy0' : 'enemy1';
        const pairs: Array<[Sprite | null, string]> = [
            [this.lowerSprite, 'lower'],
            [this.upperSprite, 'upper'],
            [this.coreSprite, 'core'],
            [this.auxSprite, 'aux'],
        ];
        for (const [sprite, part] of pairs) {
            const key = `xiongying_${suffix}_${part}_0`;
            const layout = catalog.textureLayout('hero', key);
            this.applySharedCanvasLayout(sprite, layout);
        }
        this.applyWeaponLayout(
            this.primaryPivot,
            this.primarySprite,
            catalog.textureLayout('hero', `xiongying_${suffix}_primary_0`),
        );
        this.applyWeaponLayout(
            this.secondaryPivot,
            this.secondarySprite,
            catalog.textureLayout('hero', `xiongying_${suffix}_secondary_0`),
        );
        const shadow = this.node.getChildByName('Shadow')?.getComponent(Sprite) ?? null;
        this.trimmedLayout.apply(
            shadow,
            catalog.textureLayout('hero', 'xiongying_enemy0_shadow_0'),
        );
    }

    private applySharedCanvasLayout(
        sprite: Sprite | null,
        layout: ReturnType<AnimationCatalogManager['textureLayout']>,
    ): void {
        if (!sprite || !layout) {
            return;
        }
        const transform = sprite.node.getComponent(UITransform);
        if (!transform) {
            return;
        }
        transform.setContentSize(
            layout.width * MODULE_CANVAS_SCALE,
            layout.height * MODULE_CANVAS_SCALE,
        );
        this.moduleCenters.set(sprite.node, {
            x: layout.offsetX * MODULE_CANVAS_SCALE,
            y: layout.offsetY * MODULE_CANVAS_SCALE,
        });
    }

    private applyWeaponLayout(
        pivot: Node | null,
        sprite: Sprite | null,
        layout: ReturnType<AnimationCatalogManager['textureLayout']>,
    ): void {
        if (!pivot || !sprite || !layout) {
            return;
        }
        const transform = sprite.node.getComponent(UITransform);
        if (!transform) {
            return;
        }
        transform.setContentSize(
            layout.width * MODULE_CANVAS_SCALE,
            layout.height * MODULE_CANVAS_SCALE,
        );
        sprite.node.setPosition(0, 0, sprite.node.position.z);
        this.weaponPivotCenters.set(pivot, {
            x: layout.offsetX * MODULE_CANVAS_SCALE,
            y: layout.offsetY * MODULE_CANVAS_SCALE,
        });
    }
}
