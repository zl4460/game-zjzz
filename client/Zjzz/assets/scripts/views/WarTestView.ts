import {
    Color,
    director,
    Graphics,
    instantiate,
    Node,
    Prefab,
    resources,
    Sprite,
    SpriteFrame,
    TiledMap,
    TiledMapAsset,
    UITransform,
} from 'cc';
import {
    instantiatePrefab,
    loadPrefab,
} from '../core/PrefabLoader';
import {
    AnimationCatalogManager,
    AnimationGroup,
} from '../managers/AnimationCatalogManager';
import { BattleEventModel } from '../models/BattleEventModel';
import { BattleProjectileModel } from '../models/BattleProjectileModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import {
    BattleFaction,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import { WeaponKind } from '../models/WeaponModel';
import { FormationCommand } from '../models/SquadModel';
import { StageDefinition } from '../models/StageModel';
import { BattleEffectView } from './BattleEffectView';
import { BossUnitView } from './BossUnitView';
import { CommanderUnitView } from './CommanderUnitView';
import { MinionUnitView } from './MinionUnitView';
import { ProjectileView } from './ProjectileView';
import {
    WarHUDPrefab,
    WarHudActions,
} from './prefabs/WarHUDPrefab';
import { VirtualJoystickPrefab } from './prefabs/VirtualJoystickPrefab';
import { ObjectPool } from '../utils/ObjectPool';
import {
    cameraCenter,
    worldOffsetForCamera,
} from '../utils/WorldCamera';
import {
    FactionSpriteFrameMap,
    WeaponFrameMap,
} from './prefabs/WeaponVisualFrames';
import { WeaponAudioView } from './WeaponAudioView';
import { MapElementView } from './MapElementView';
import { activeSlotMilestoneCount } from '../models/SlotMilestoneModel';
import { LoadoutCombatModel } from '../models/LoadoutCombatModel';

const PROJECTILE_POOL_CAPACITY = 256;
const PROJECTILE_POOL_PREWARM = 96;
const UNIT_SORT_INTERVAL = 0.1;
const VIEWPORT_WIDTH = 1334;
const VIEWPORT_HEIGHT = 750;
const CAMPAIGN_BACKGROUND_PATH =
    'maps/themes/industrial-wasteland-v2/ground/spriteFrame';
const FALLBACK_BACKGROUND_PATH =
    'ui/public/battlefield_empty/spriteFrame';

interface StructureVisual {
    node: Node;
    graphics: Graphics;
    radius: number;
    lastHealthRatio: number;
}

/**
 * WarTest 世界表现和预制体装配入口。
 * 战场地面/单位/弹道属于玩法表现；全部可视 UI 从 resources 预制体加载。
 */
export class WarTestView {
    private readonly worldLayer: Node;
    private readonly groundLayer: Node;
    private readonly unitLayer: Node;
    private readonly mapElementLayer: Node;
    private readonly mapElementView: MapElementView;
    private readonly projectileLayer: Node;
    private readonly hitEffectLayer: Node;
    private readonly deathEffectLayer: Node;
    private readonly uiLayer: Node;
    private readonly unitViews = new Map<
        string,
        CommanderUnitView | MinionUnitView | BossUnitView
    >();
    private readonly structureViews = new Map<string, StructureVisual>();
    private readonly projectileViews = new Map<string, ProjectileView>();
    private hitEffects: BattleEffectView | null = null;
    private deathEffects: BattleEffectView | null = null;
    private readonly actions: WarHudActions;
    private commanderPrefab: Prefab | null = null;
    private minionPrefab: Prefab | null = null;
    private bossPrefab: Prefab | null = null;
    private projectileFrames: WeaponFrameMap = {
        PLAYER: {},
        ENEMY: {},
    };
    private hitFrames: WeaponFrameMap = {
        PLAYER: {},
        ENEMY: {},
    };
    private projectilePrefab: Prefab | null = null;
    private projectilePool: ObjectPool<Node> | null = null;
    private laserCoreFrame: SpriteFrame | null = null;
    private glowFrames: FactionSpriteFrameMap = {};
    private hud: WarHUDPrefab | null = null;
    private joystick: VirtualJoystickPrefab | null = null;
    private tiledMapNode: Node | null = null;
    private readonly weaponAudio: WeaponAudioView;
    private groundFallback: Node | null = null;
    private sortElapsed = 0;
    private syncStatus: string | null = null;
    private exitPrompt: string | null = null;

    constructor(
        root: Node,
        actions: WarHudActions,
        private readonly stage: StageDefinition | null = null,
        private readonly tiledMapAsset?: TiledMapAsset,
    ) {
        this.actions = actions;
        const rootTransform = root.getComponent(UITransform) ?? root.addComponent(UITransform);
        rootTransform.setContentSize(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

        this.worldLayer = this.createLayer(root, 'WorldLayer');
        if (this.stage) {
            this.worldLayer.getComponent(UITransform)?.setContentSize(
                this.stage.map.world.width,
                this.stage.map.world.height,
            );
        }
        this.groundLayer = this.createLayer(this.worldLayer, 'GroundLayer');
        this.createLayer(this.worldLayer, 'ShadowLayer');
        this.mapElementLayer = this.createLayer(
            this.worldLayer,
            'MapElementLayer',
        );
        this.mapElementView = new MapElementView(this.mapElementLayer);
        this.unitLayer = this.createLayer(this.worldLayer, 'UnitLayer');
        this.projectileLayer = this.createLayer(
            this.worldLayer,
            'ProjectileLayer',
        );
        this.hitEffectLayer = this.createLayer(
            this.worldLayer,
            'HitEffectLayer',
        );
        this.deathEffectLayer = this.createLayer(
            this.worldLayer,
            'DeathEffectLayer',
        );
        this.uiLayer = this.createLayer(root, 'UILayer');
        this.weaponAudio = new WeaponAudioView(this.uiLayer);

        this.drawGround(this.groundLayer);
    }

    async initialize(): Promise<void> {
        const [
            commanderPrefab,
            minionPrefab,
            bossPrefab,
            projectilePrefab,
            combatFxPrefab,
            hudNode,
            joystickNode,
            battlefieldFrame,
            projectileFrames,
            hitFrames,
            laserCoreFrame,
            glowFrames,
        ] = await Promise.all([
            loadPrefab('ui/BattleCommander/BattleCommander'),
            loadPrefab('ui/BattleMinion/BattleMinion'),
            loadPrefab('ui/BattleBoss/BattleBoss'),
            loadPrefab('ui/WarProjectile/WarProjectile'),
            loadPrefab('ui/WarCombatFx/WarCombatFx'),
            instantiatePrefab('ui/WarHUD/WarHUD'),
            instantiatePrefab('ui/WarJoystick/WarJoystick'),
            this.tiledMapAsset
                ? Promise.resolve(null)
                : this.loadBattlefieldFrame(),
            this.loadWeaponFrames('bullet'),
            this.loadWeaponFrames('bullet_effect'),
            this.loadSpriteFrame('ui/public/bar_white/spriteFrame')
                .catch((error: unknown) => {
                    console.warn('[WarTest] 激光实体光核加载失败', error);
                    return null;
                }),
            this.loadGlowFrames(),
            this.stage && !this.tiledMapAsset
                ? this.mapElementView.initialize(this.stage)
                : Promise.resolve(),
            this.weaponAudio.initialize(),
            // null,
        ]);
        if (this.tiledMapAsset) {
            this.initializeTiledMap(this.tiledMapAsset);
        } else if (battlefieldFrame) {
            this.applyBattlefieldBackground(battlefieldFrame);
        }
        this.commanderPrefab = commanderPrefab;
        this.minionPrefab = minionPrefab;
        this.bossPrefab = bossPrefab;
        this.projectileFrames = projectileFrames;
        this.hitFrames = hitFrames;
        this.laserCoreFrame = laserCoreFrame;
        this.glowFrames = glowFrames;
        this.projectilePrefab = projectilePrefab;
        this.projectilePool = new ObjectPool(
            () => this.createProjectileNode(),
            PROJECTILE_POOL_CAPACITY,
            (node) => node.destroy(),
        );
        this.projectilePool.prewarm(PROJECTILE_POOL_PREWARM);
        this.hitEffects = new BattleEffectView(
            this.hitEffectLayer,
            combatFxPrefab,
            this.hitFrames,
            this.projectileFrames,
            this.glowFrames,
        );
        this.deathEffects = new BattleEffectView(
            this.deathEffectLayer,
            combatFxPrefab,
            this.hitFrames,
            this.projectileFrames,
            this.glowFrames,
        );
        hudNode.parent = this.uiLayer;
        hudNode.setPosition(0, 0, 0);
        this.hud = hudNode.getComponent(WarHUDPrefab);
        if (!this.hud) {
            throw new Error('WarHUD 预制体缺少 WarHUDPrefab 组件');
        }
        this.hud.bindActions(this.actions);
        this.hud.bindFireButton();

        const captureNode = this.createJoystickCapture();
        joystickNode.parent = this.uiLayer;
        joystickNode.setPosition(0, 0, 0);
        this.joystick = joystickNode.getComponent(VirtualJoystickPrefab);
        if (!this.joystick) {
            throw new Error('WarJoystick 预制体缺少 VirtualJoystickPrefab 组件');
        }
        this.joystick.bindInput(captureNode);
        captureNode.setSiblingIndex(0);
        joystickNode.setSiblingIndex(1);
        hudNode.setSiblingIndex(2);
    }

    sync(
        field: BattlefieldModel,
        deltaSeconds: number,
        fps: number,
        paused: boolean,
        speed: number,
        manualControl: boolean,
        formationCommand: FormationCommand,
    ): void {
        this.syncWorldCamera(field);
        for (const unit of field.units.values()) {
            if (unit.isStructure) {
                this.syncStructureUnit(unit);
            } else {
                this.syncUnit(unit, deltaSeconds);
            }
        }
        this.syncProjectiles(field.projectiles);
        this.sortElapsed += deltaSeconds;
        if (this.sortElapsed >= UNIT_SORT_INTERVAL) {
            this.sortElapsed = 0;
            this.sortUnits();
        }
        const commander = field.units.get('P-COMMANDER');
        const loadout = commander?.loadoutCombat;
        const milestones = loadout
            ? loadoutMilestoneCount(loadout)
            : commander
                ? activeSlotMilestoneCount(commander.milestones)
                : 0;
        this.hud?.setStats({
            fps,
            tick: field.tick,
            elapsedSeconds: field.elapsedSeconds,
            playerAlive: field.aliveCount('PLAYER'),
            enemyAlive: field.aliveCount('ENEMY'),
            projectileCount: field.projectiles.length,
            paused,
            speed,
            manualControl,
            drawCalls: director.root?.device.numDrawCalls ?? 0,
            projectilePoolFree: this.projectilePool?.size ?? 0,
            effectPoolActive: (this.hitEffects?.activeCount ?? 0)
                + (this.deathEffects?.activeCount ?? 0),
            effectPoolFree: (this.hitEffects?.freeCount ?? 0)
                + (this.deathEffects?.freeCount ?? 0),
            mode: field.mode,
            missionStatus: field.missionStatusText,
            waveNumber: field.waveNumber,
            waveCount: field.waveCount,
            waveState: field.waveState,
            waveCountdown: field.waveCountdown,
            formationCommand,
            commanderHp: commander?.hp,
            commanderMaxHp: commander?.maxHp,
            commanderShield: commander?.shield,
            commanderEnergy: loadout?.energy,
            commanderMaxEnergy: loadout?.maxEnergy,
            commanderEnergyRegen: loadout?.armorStats.energyRegen,
            commanderIncomingFacing: loadout?.lastIncomingFacing ?? null,
            milestoneCount: milestones,
            milestoneTotal: loadout ? 4 : 12,
        }, deltaSeconds);
        this.hud?.setResult(field.result);
        let status = '';
        if (this.exitPrompt && !field.result) {
            status = this.exitPrompt;
        } else if (field.result) {
            status = this.syncStatus ?? '战斗结束：点击“重开”重新开始';
        } else if (field.mode === 'CAMPAIGN') {
            if (field.waveState === 'CLEARED') {
                status = `第 ${field.waveNumber} 波已清理 · ${field.waveCountdown.toFixed(1)} 秒后下一波`;
            } else if (field.waveState === 'BOSS') {
                status = '精英 Boss 出现：注意火焰弹与导弹';
            } else {
                status = `第 ${field.waveNumber}/${field.waveCount} 波 · 消灭全部敌人`;
            }
        } else if (field.mode === 'MISSION') {
            status = field.missionStatusText || '正在执行任务';
        } else {
            status = manualControl
                ? '拖动左侧摇杆移动，按住右侧按钮开火'
                : '自动战斗中：主机甲和 61 个小兵由 AI 控制';
        }
        this.hud?.setStatus(this.statusWithCommander(field, status));
    }

    getMoveDirection(): { x: number; y: number } {
        const direction = this.joystick?.getDirection();
        return direction ? { x: direction.x, y: direction.y } : { x: 0, y: 0 };
    }

    isFireHeld(): boolean {
        return this.hud?.isFireHeld() ?? false;
    }

    private statusWithCommander(
        field: BattlefieldModel,
        status: string,
    ): string {
        const commander = field.units.get('P-COMMANDER');
        if (!commander) {
            return status;
        }
        if (commander.loadoutCombat) {
            return status;
        }
        const shield = commander.shield > 0
            ? `  护盾 ${Math.ceil(commander.shield)}`
            : '';
        const loadout = commander.loadoutCombat;
        const energy = loadout
            ? `  能量 ${Math.ceil(loadout.energy)}/${Math.ceil(loadout.maxEnergy)}`
            : '';
        const milestones = loadout
            ? loadoutMilestoneCount(loadout)
            : activeSlotMilestoneCount(commander.milestones);
        const milestoneTotal = loadout ? 4 : 12;
        const telemetry = `HP ${Math.ceil(commander.hp)}/${commander.maxHp}`
            + `${shield}`
            + energy
            + (milestones > 0 ? `  里程碑 ${milestones}/${milestoneTotal}` : '');
        return `${status}  |  ${telemetry}`;
    }

    consumeEvents(events: readonly BattleEventModel[]): void {
        for (const event of events) {
            this.weaponAudio.play(event);
            if (event.type === 'DEATH') {
                this.deathEffects?.spawn(event);
            } else {
                this.hitEffects?.spawn(event);
            }
        }
    }

    reset(): void {
        this.syncStatus = null;
        this.exitPrompt = null;
        this.joystick?.reset();
        this.hitEffects?.reset();
        this.deathEffects?.reset();
        for (const view of this.unitViews.values()) {
            view.node.active = false;
        }
        for (const view of this.structureViews.values()) {
            view.node.active = false;
        }
        for (const view of this.projectileViews.values()) {
            view.node.active = false;
            this.projectilePool?.release(view.node);
        }
        this.projectileViews.clear();
        this.sortElapsed = 0;
    }

    setSyncStatus(text: string): void {
        this.syncStatus = text;
        this.hud?.setStatus(text);
    }

    setExitPrompt(text: string | null): void {
        this.exitPrompt = text;
        if (text) {
            this.hud?.setStatus(text);
        }
    }

    private syncUnit(unit: BattleUnitModel, deltaSeconds: number): void {
        let view = this.unitViews.get(unit.id);
        if (!view) {
            if (unit.isBoss) {
                if (!this.bossPrefab) {
                    throw new Error('Boss 预制体尚未加载');
                }
                view = new BossUnitView(this.unitLayer, this.bossPrefab, unit);
            } else if (unit.isCommander) {
                if (!this.commanderPrefab) {
                    throw new Error('主机甲预制体尚未加载');
                }
                view = new CommanderUnitView(this.unitLayer, this.commanderPrefab, unit);
            } else {
                if (!this.minionPrefab) {
                    throw new Error('小兵预制体尚未加载');
                }
                view = new MinionUnitView(this.unitLayer, this.minionPrefab, unit);
            }
            this.unitViews.set(unit.id, view);
        }
        view.sync(unit, deltaSeconds);
    }

    private syncStructureUnit(unit: BattleUnitModel): void {
        let view = this.structureViews.get(unit.id);
        if (!view) {
            const node = new Node(`DefendTarget:${unit.structureId ?? unit.id}`);
            node.layer = this.mapElementLayer.layer;
            node.parent = this.mapElementLayer;
            node.addComponent(UITransform).setContentSize(
                unit.radius * 3,
                unit.radius * 3,
            );
            const graphics = node.addComponent(Graphics);
            view = {
                node,
                graphics,
                radius: unit.radius,
                lastHealthRatio: -1,
            };
            this.structureViews.set(unit.id, view);
        }
        view.node.setPosition(unit.position.x, unit.position.y, 0);
        view.node.active = unit.alive;
        const flashScale = unit.hitFlashSeconds > 0 ? 1.08 : 1;
        view.node.setScale(flashScale, flashScale, 1);
        const ratio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
        if (Math.abs(ratio - view.lastHealthRatio) > 0.001) {
            view.lastHealthRatio = ratio;
            this.drawStructureTarget(view, ratio);
        }
    }

    private drawStructureTarget(
        view: StructureVisual,
        healthRatio: number,
    ): void {
        const graphics = view.graphics;
        const radius = view.radius;
        const barWidth = Math.max(64, radius * 2);
        const barHeight = 7;
        const barY = radius + 17;
        graphics.clear();
        graphics.fillColor = new Color(27, 47, 54, 105);
        graphics.circle(0, 0, radius);
        graphics.fill();
        graphics.lineWidth = 2;
        graphics.strokeColor = new Color(86, 222, 234, 210);
        graphics.circle(0, 0, radius);
        graphics.stroke();
        graphics.fillColor = new Color(15, 27, 31, 225);
        graphics.roundRect(-barWidth / 2, barY, barWidth, barHeight, 2);
        graphics.fill();
        graphics.fillColor = healthRatio > 0.5
            ? new Color(77, 222, 207, 245)
            : healthRatio > 0.25
                ? new Color(245, 183, 72, 245)
                : new Color(238, 83, 73, 245);
        graphics.roundRect(
            -barWidth / 2,
            barY,
            barWidth * Math.max(0, Math.min(1, healthRatio)),
            barHeight,
            2,
        );
        graphics.fill();
    }

    private syncProjectiles(projectiles: readonly BattleProjectileModel[]): void {
        const activeIds = new Set<string>();
        for (const projectile of projectiles) {
            activeIds.add(projectile.id);
            let view = this.projectileViews.get(projectile.id);
            if (!view) {
                const node = this.projectilePool?.acquire()
                    ?? this.createProjectileNode();
                node.active = true;
                node.name = projectile.id;
                try {
                    view = new ProjectileView(
                        node,
                        projectile,
                        this.projectileFrames,
                        this.laserCoreFrame,
                        this.glowFrames,
                    );
                    this.projectileViews.set(projectile.id, view);
                } catch (error) {
                    node.active = false;
                    this.projectilePool?.release(node);
                    throw error;
                }
            }
            view.sync(projectile);
        }
        for (const [id, view] of this.projectileViews) {
            if (!activeIds.has(id)) {
                view.node.active = false;
                this.projectilePool?.release(view.node);
                this.projectileViews.delete(id);
            }
        }
    }

    private createProjectileNode(): Node {
        if (!this.projectilePrefab) {
            throw new Error('弹道预制体尚未加载');
        }
        const node = instantiate(this.projectilePrefab);
        node.layer = this.projectileLayer.layer;
        node.parent = this.projectileLayer;
        node.active = false;
        return node;
    }

    private sortUnits(): void {
        const views = [...this.unitViews.values()]
            .filter((view) => view.node.active)
            .sort((a, b) => b.node.position.y - a.node.position.y);
        views.forEach((view, index) => view.node.setSiblingIndex(index));
    }

    private drawGround(layer: Node): void {
        const worldWidth = this.stage?.map.world.width ?? VIEWPORT_WIDTH;
        const worldHeight = this.stage?.map.world.height ?? VIEWPORT_HEIGHT;
        const node = new Node('GroundFallback');
        node.layer = layer.layer;
        node.parent = layer;
        node.addComponent(UITransform).setContentSize(worldWidth, worldHeight);
        this.groundFallback = node;
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(39, 48, 52, 255);
        graphics.rect(
            -worldWidth / 2,
            -worldHeight / 2,
            worldWidth,
            worldHeight,
        );
        graphics.fill();

        const grid = new Node('GroundGrid');
        grid.layer = layer.layer;
        grid.parent = layer;
        grid.addComponent(UITransform).setContentSize(
            worldWidth,
            worldHeight,
        );
        const gridGraphics = grid.addComponent(Graphics);
        gridGraphics.lineWidth = 1;
        gridGraphics.strokeColor = new Color(62, 77, 83, 45);
        for (let x = -worldWidth / 2; x <= worldWidth / 2; x += 120) {
            gridGraphics.moveTo(x, -worldHeight / 2);
            gridGraphics.lineTo(x, worldHeight / 2);
        }
        for (let y = -worldHeight / 2; y <= worldHeight / 2; y += 120) {
            gridGraphics.moveTo(-worldWidth / 2, y);
            gridGraphics.lineTo(worldWidth / 2, y);
        }
        gridGraphics.stroke();
        gridGraphics.lineWidth = 2;
        gridGraphics.strokeColor = new Color(110, 132, 140, 80);
        gridGraphics.rect(
            -worldWidth / 2,
            -worldHeight / 2,
            worldWidth,
            worldHeight,
        );
        gridGraphics.stroke();
    }

    private applyBattlefieldBackground(frame: SpriteFrame): void {
        const node = new Node('BattlefieldBackground');
        node.layer = this.worldLayer.layer;
        node.parent = this.worldLayer;
        node.setPosition(0, 0, 0);
        const transform = node.addComponent(UITransform);
        transform.setContentSize(
            this.stage?.map.world.width ?? VIEWPORT_WIDTH,
            this.stage?.map.world.height ?? VIEWPORT_HEIGHT,
        );
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        node.setSiblingIndex(0);
        if (this.groundFallback) {
            this.groundFallback.active = false;
        }
    }

    private initializeTiledMap(asset: TiledMapAsset): void {
        const node = new Node('TiledMapRuntime');
        node.layer = this.groundLayer.layer;
        node.parent = this.groundLayer;
        node.setPosition(0, 0, 0);
        node.addComponent(UITransform);
        const tiledMap = node.addComponent(TiledMap);
        tiledMap.enableCulling = false;
        tiledMap.tmxAsset = asset;
        this.tiledMapNode = node;
        if (this.groundFallback) {
            this.groundFallback.active = false;
        }
    }

    private syncWorldCamera(field: BattlefieldModel): void {
        if (!this.stage) {
            this.worldLayer.setPosition(0, 0, 0);
            return;
        }
        const commander = field.units.get('P-COMMANDER');
        const fallback = this.stage.map.markers.player_command;
        const center = commander?.alive
            ? commander.position
            : fallback ?? { x: 0, y: 0 };
        const world = this.stage.map.world;
        const camera = cameraCenter(
            center,
            world,
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT,
        );
        const offset = worldOffsetForCamera(camera);
        this.worldLayer.setPosition(offset.x, offset.y, 0);
    }

    private loadSpriteFrame(path: string): Promise<SpriteFrame> {
        return new Promise<SpriteFrame>((resolve, reject) => {
            resources.load(path, SpriteFrame, (error, frame) => {
                if (error || !frame) {
                    reject(error ?? new Error(`图片加载失败：${path}`));
                    return;
                }
                resolve(frame);
            });
        });
    }

    private async loadBattlefieldFrame(): Promise<SpriteFrame | null> {
        const stageGround = this.stage?.map.ground;
        if (stageGround) {
            try {
                return await this.loadSpriteFrame(stageGround);
            } catch (error: unknown) {
                console.warn(`[WarTest] 关卡底图加载失败：${stageGround}`, error);
            }
        }
        try {
            return await this.loadSpriteFrame(CAMPAIGN_BACKGROUND_PATH);
        } catch (error: unknown) {
            console.warn('[WarTest] P0 公路检查站底图加载失败，回退旧战场', error);
        }
        return this.loadSpriteFrame(FALLBACK_BACKGROUND_PATH)
            .catch((error: unknown) => {
                console.warn('[WarTest] 旧战场底图也不可用，使用纯色地面', error);
                return null;
            });
    }

    private loadOptionalSpriteFrame(path: string): Promise<SpriteFrame | null> {
        return this.loadSpriteFrame(path).catch((error: unknown) => {
            console.warn(`[WarTest] 武器特效加载失败：${path}`, error);
            return null;
        });
    }

    private async loadWeaponFrames(group: 'bullet' | 'bullet_effect'): Promise<WeaponFrameMap> {
        const result: WeaponFrameMap = {
            PLAYER: {},
            ENEMY: {},
        };
        const entries: Array<[WeaponKind, string]> = [
            ['BULLET', 'bullet'],
            ['SHELL', 'shell'],
            ['MISSILE', 'missile'],
            ['LASER', 'laser'],
            ['ENERGY', 'energy'],
            ['FLAME', 'flame'],
        ];
        const catalog = AnimationCatalogManager.active;
        const animationGroup: AnimationGroup = group;
        await Promise.all(entries.map(async ([kind, name]) => {
            const playerKey = group === 'bullet'
                ? `${name}_enemy0`
                : `hit_${name}_enemy0`;
            const enemyKey = group === 'bullet'
                ? `${name}_enemy1`
                : `hit_${name}_enemy1`;
            const [player, enemy] = await Promise.all([
                this.loadOptionalSpriteFrame(
                    catalog.framePath(animationGroup, playerKey),
                ),
                this.loadOptionalSpriteFrame(
                    catalog.framePath(animationGroup, enemyKey),
                ),
            ]);
            if (player) {
                result.PLAYER[kind] = player;
            }
            if (enemy) {
                result.ENEMY[kind] = enemy;
            }
        }));
        return result;
    }

    private async loadGlowFrames(): Promise<FactionSpriteFrameMap> {
        const catalog = AnimationCatalogManager.active;
        const [player, enemy] = await Promise.all([
            this.loadOptionalSpriteFrame(
                catalog.framePath('bullet_effect', 'glow_enemy0'),
            ),
            this.loadOptionalSpriteFrame(
                catalog.framePath('bullet_effect', 'glow_enemy1'),
            ),
        ]);
        const result: FactionSpriteFrameMap = {};
        if (player) {
            result.PLAYER = player;
        }
        if (enemy) {
            result.ENEMY = enemy;
        }
        return result;
    }

    private createLayer(parent: Node, name: string): Node {
        const node = new Node(name);
        node.layer = parent.layer;
        node.parent = parent;
        node.addComponent(UITransform).setContentSize(1334, 750);
        return node;
    }

    private createJoystickCapture(): Node {
        const node = new Node('DynamicJoystickInput');
        node.layer = this.uiLayer.layer;
        node.parent = this.uiLayer;
        node.setPosition(0, 0, 0);
        node.addComponent(UITransform).setContentSize(
            VIEWPORT_WIDTH,
            VIEWPORT_HEIGHT,
        );
        return node;
    }
}

function loadoutMilestoneCount(loadout: LoadoutCombatModel): number {
    const { armorTier, weaponTier } = loadout.milestones;
    return (armorTier >= 3 ? 1 : 0)
        + (armorTier >= 5 ? 1 : 0)
        + (weaponTier >= 3 ? 1 : 0)
        + (weaponTier >= 5 ? 1 : 0);
}
