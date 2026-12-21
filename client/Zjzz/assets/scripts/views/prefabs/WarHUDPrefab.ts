import {
    _decorator,
    BlockInputEvents,
    Color,
    Component,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Node,
    UITransform,
    VerticalTextAlignment,
    view,
} from 'cc';
import { BattleResultModel } from '../../models/BattleResultModel';
import { BattleMode } from '../../models/BattlefieldModel';
import { FormationCommand } from '../../models/SquadModel';

const { ccclass, property } = _decorator;

export interface WarHudActions {
    togglePause(): void;
    toggleSpeed(): void;
    toggleControl(): void;
    cycleFormation(): void;
    reset(): void;
    openHangar(): void;
    openMain(): void;
}

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

function childLabel(node: Node, name: string): Label | null {
    return node.getChildByName(name)?.getComponent(Label) ?? null;
}

export interface WarHudStats {
    fps: number;
    tick: number;
    elapsedSeconds: number;
    playerAlive: number;
    enemyAlive: number;
    projectileCount: number;
    paused: boolean;
    speed: number;
    manualControl: boolean;
    drawCalls: number;
    projectilePoolFree: number;
    effectPoolActive: number;
    effectPoolFree: number;
    mode: BattleMode;
    missionStatus: string;
    waveNumber: number;
    waveCount: number;
    waveState: string;
    waveCountdown: number;
    formationCommand: FormationCommand;
    commanderHp?: number;
    commanderMaxHp?: number;
    commanderShield?: number;
    commanderEnergy?: number;
    commanderMaxEnergy?: number;
    commanderEnergyRegen?: number;
    commanderIncomingFacing?: 'FRONT' | 'SIDE' | 'REAR' | null;
    milestoneCount?: number;
    milestoneTotal?: number;
}

/**
 * WarTest HUD 预制体的运行时绑定组件。
 * 只绑定预制体控件、刷新文字和转发按钮/开火输入。
 */
@ccclass('WarHUDPrefab')
export class WarHUDPrefab extends Component {
    @property(Label)
    titleLabel: Label | null = null;

    @property(Label)
    statsLabel: Label | null = null;

    @property(Label)
    debugLabel: Label | null = null;

    @property(Label)
    statusLabel: Label | null = null;

    @property(Label)
    pauseLabel: Label | null = null;

    @property(Label)
    speedLabel: Label | null = null;

    @property(Label)
    manualLabel: Label | null = null;

    @property(Label)
    formationLabel: Label | null = null;

    @property(Label)
    fireLabel: Label | null = null;

    @property(Node)
    pauseButton: Node | null = null;

    @property(Node)
    speedButton: Node | null = null;

    @property(Node)
    resetButton: Node | null = null;

    @property(Node)
    hangarButton: Node | null = null;

    @property(Node)
    mainButton: Node | null = null;

    @property(Node)
    manualButton: Node | null = null;

    @property(Node)
    formationButton: Node | null = null;

    @property(Node)
    fireButton: Node | null = null;

    @property(Node)
    joystickAnchor: Node | null = null;

    @property(Node)
    resultPanel: Node | null = null;

    @property(Label)
    resultLabel: Label | null = null;

    private fireHeld = false;
    private readonly initialPositions = new Map<Node, { x: number; y: number; z: number }>();
    private laidOutWidth = 0;
    private debugRefreshElapsed = 0;
    private lastTitle = '';
    private lastStats = '';
    private lastDebug = '';
    private lastPause = '';
    private lastSpeed = '';
    private lastManual = '';
    private lastFormation = '';
    private lastFire = '';
    private lastStatus = '';
    private lastResult = '';
    private telemetryMode = false;
    private telemetryBars: Node | null = null;
    private telemetryHpBar: Graphics | null = null;
    private telemetryEnergyBar: Graphics | null = null;
    private lastMilestoneCount = -1;
    private milestoneFlashSeconds = 0;
    private pauseMenu: Node | null = null;
    private pauseContinueLabel: Label | null = null;
    private pauseMainLabel: Label | null = null;
    private pauseHangarLabel: Label | null = null;
    private pauseConfirmTarget: 'Main' | 'Hangar' | null = null;

    lateUpdate(): void {
        if (Math.abs(view.getVisibleSize().width - this.laidOutWidth) > 0.5) {
            this.layoutForViewport();
        }
    }

    bindActions(actions: WarHudActions): void {
        this.layoutForViewport();
        this.bindPressFeedback(this.pauseButton);
        this.bindPressFeedback(this.speedButton);
        this.bindPressFeedback(this.resetButton);
        this.bindPressFeedback(this.hangarButton);
        this.bindPressFeedback(this.mainButton);
        this.bindPressFeedback(this.manualButton);
        this.bindPressFeedback(this.formationButton);
        this.createPauseMenu(actions);
        this.pauseButton?.on(Node.EventType.TOUCH_END, actions.togglePause);
        this.speedButton?.on(Node.EventType.TOUCH_END, actions.toggleSpeed);
        this.resetButton?.on(Node.EventType.TOUCH_END, actions.reset);
        this.hangarButton?.on(Node.EventType.TOUCH_END, actions.openHangar);
        this.mainButton?.on(Node.EventType.TOUCH_END, actions.openMain);
        this.manualButton?.on(Node.EventType.TOUCH_END, actions.toggleControl);
        this.formationButton?.on(
            Node.EventType.TOUCH_END,
            actions.cycleFormation,
        );
    }

    private createPauseMenu(actions: WarHudActions): void {
        if (this.pauseMenu) {
            return;
        }
        const menu = new Node('PauseMenu');
        menu.layer = this.node.layer;
        menu.parent = this.node;
        menu.setPosition(0, 0, 0);
        menu.addComponent(UITransform).setContentSize(1334, 750);
        menu.addComponent(BlockInputEvents);
        const graphics = menu.addComponent(Graphics);
        graphics.fillColor = new Color(3, 9, 14, 185);
        graphics.rect(-667, -375, 1334, 750);
        graphics.fill();
        graphics.fillColor = new Color(12, 31, 44, 250);
        graphics.rect(-270, -205, 540, 410);
        graphics.fill();
        graphics.lineWidth = 2;
        graphics.strokeColor = new Color(104, 196, 225, 230);
        graphics.rect(-270, -205, 540, 410);
        graphics.stroke();

        this.createPauseLabel(
            menu,
            '暂停',
            30,
            new Color(236, 247, 252, 255),
            146,
        );
        this.createPauseLabel(
            menu,
            '本局不会自动结算',
            16,
            new Color(151, 190, 207, 255),
            105,
        );

        const continueButton = this.createPauseButton(
            menu,
            '继续战斗',
            40,
            true,
        );
        this.pauseContinueLabel = childLabel(continueButton, 'Label');
        this.bindPressFeedback(continueButton);
        continueButton.on(Node.EventType.TOUCH_END, () => {
            this.resetPauseConfirm();
            actions.togglePause();
        });

        const mainButton = this.createPauseButton(
            menu,
            '返回主城',
            -42,
            false,
        );
        this.pauseMainLabel = childLabel(mainButton, 'Label');
        this.bindPressFeedback(mainButton);
        mainButton.on(Node.EventType.TOUCH_END, () => {
            this.handlePauseExit(
                'Main',
                actions,
            );
        });

        const hangarButton = this.createPauseButton(
            menu,
            '返回机库',
            -124,
            false,
        );
        this.pauseHangarLabel = childLabel(hangarButton, 'Label');
        this.bindPressFeedback(hangarButton);
        hangarButton.on(Node.EventType.TOUCH_END, () => {
            this.handlePauseExit(
                'Hangar',
                actions,
            );
        });

        menu.active = false;
        menu.setSiblingIndex(this.node.children.length - 1);
        this.pauseMenu = menu;
    }

    private createPauseLabel(
        parent: Node,
        text: string,
        fontSize: number,
        color: Color,
        y: number,
    ): Label {
        const node = new Node(`PauseLabel:${text}`);
        node.layer = parent.layer;
        node.parent = parent;
        node.setPosition(0, y, 0);
        node.addComponent(UITransform).setContentSize(480, 42);
        const result = node.addComponent(Label);
        result.string = text;
        result.fontSize = fontSize;
        result.lineHeight = fontSize + 6;
        result.color = color;
        result.horizontalAlign = HorizontalTextAlignment.CENTER;
        result.verticalAlign = VerticalTextAlignment.CENTER;
        return result;
    }

    private createPauseButton(
        parent: Node,
        text: string,
        y: number,
        primary: boolean,
    ): Node {
        const node = new Node(`PauseButton:${text}`);
        node.layer = parent.layer;
        node.parent = parent;
        node.setPosition(0, y, 0);
        node.addComponent(UITransform).setContentSize(320, 64);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = primary
            ? new Color(205, 126, 54, 255)
            : new Color(25, 57, 75, 255);
        graphics.rect(-160, -32, 320, 64);
        graphics.fill();
        graphics.lineWidth = 2;
        graphics.strokeColor = primary
            ? new Color(255, 208, 128, 255)
            : new Color(102, 177, 205, 255);
        graphics.rect(-160, -32, 320, 64);
        graphics.stroke();

        const labelNode = new Node('Label');
        labelNode.layer = node.layer;
        labelNode.parent = node;
        labelNode.setPosition(0, 0, 0);
        labelNode.addComponent(UITransform).setContentSize(286, 42);
        const result = labelNode.addComponent(Label);
        result.string = text;
        result.fontSize = 20;
        result.lineHeight = 28;
        result.color = primary
            ? new Color(34, 22, 12, 255)
            : new Color(229, 243, 249, 255);
        result.horizontalAlign = HorizontalTextAlignment.CENTER;
        result.verticalAlign = VerticalTextAlignment.CENTER;
        return node;
    }

    private handlePauseExit(
        target: 'Main' | 'Hangar',
        actions: WarHudActions,
    ): void {
        const confirmed = this.pauseConfirmTarget === target;
        if (!confirmed) {
            this.pauseConfirmTarget = target;
            this.setPauseExitLabels();
        } else {
            this.resetPauseConfirm();
        }
        if (target === 'Main') {
            actions.openMain();
        } else {
            actions.openHangar();
        }
    }

    private setPauseExitLabels(): void {
        if (this.pauseMainLabel) {
            this.pauseMainLabel.string = this.pauseConfirmTarget === 'Main'
                ? '再次点击确认返回主城'
                : '返回主城';
        }
        if (this.pauseHangarLabel) {
            this.pauseHangarLabel.string = this.pauseConfirmTarget === 'Hangar'
                ? '再次点击确认返回机库'
                : '返回机库';
        }
    }

    private resetPauseConfirm(): void {
        this.pauseConfirmTarget = null;
        this.setPauseExitLabels();
    }

    private layoutForViewport(): void {
        const visibleWidth = view.getVisibleSize().width;
        if (Math.abs(visibleWidth - this.laidOutWidth) <= 0.5) {
            return;
        }
        this.laidOutWidth = visibleWidth;
        const halfWidth = visibleWidth / 2;
        const inset = 12;

        const topButtons = [
            this.resetButton,
            this.speedButton,
            this.pauseButton,
            this.hangarButton,
            this.mainButton,
        ];
        const touchSize = 88;
        const touchSpacing = 96;
        let touchRight = halfWidth - inset;
        for (const button of topButtons) {
            this.setTouchSize(button, touchSize, touchSize);
            this.setX(button, touchRight - touchSize / 2);
            touchRight -= touchSpacing;
        }

        const statusPanel = this.node.getChildByName('TopStatusPanel');
        const rightControlLeft = halfWidth
            - inset
            - topButtons.length * touchSpacing
            + (touchSpacing - touchSize);
        const statusPanelHalfWidth = this.halfWidthOf(statusPanel);
        const statusX = Math.min(
            0,
            rightControlLeft - inset - statusPanelHalfWidth,
        );
        this.setX(statusPanel, statusX);
        const titleBase = this.initialPositionOf(this.titleLabel?.node ?? null);
        this.titleLabel?.node.setPosition(
            statusX,
            titleBase.y,
            titleBase.z,
        );
        const statsBase = this.initialPositionOf(this.statsLabel?.node ?? null);
        this.statsLabel?.node.setPosition(
            statusX,
            statsBase.y,
            statsBase.z,
        );

        const debugPanel = this.node.getChildByName('DebugPanel');
        const debugBase = this.initialPositionOf(debugPanel);
        debugPanel?.setPosition(
            -halfWidth + this.halfWidthOf(debugPanel) + inset,
            debugBase.y,
            debugBase.z,
        );
        this.setTouchSize(this.manualButton, 88, 88);
        this.setTouchSize(this.formationButton, 88, 88);
        this.placeFromLeft(this.manualButton, halfWidth, inset);
        const manualX = this.manualButton?.position.x ?? 0;
        this.setX(this.formationButton, manualX + 96);
        this.placeFromLeft(this.joystickAnchor, halfWidth, inset);
        this.placeFromRight(this.fireButton, halfWidth, inset);

        const statusTransform = this.statusLabel?.node.getComponent(UITransform);
        statusTransform?.setContentSize(Math.max(480, visibleWidth - inset * 2), 30);
    }

    private placeFromLeft(node: Node | null, halfWidth: number, inset: number): void {
        if (!node) {
            return;
        }
        const base = this.initialPositionOf(node);
        node.setPosition(
            -halfWidth + this.halfWidthOf(node) + inset,
            base.y,
            base.z,
        );
    }

    private placeFromRight(node: Node | null, halfWidth: number, inset: number): void {
        if (!node) {
            return;
        }
        const base = this.initialPositionOf(node);
        node.setPosition(
            halfWidth - this.halfWidthOf(node) - inset,
            base.y,
            base.z,
        );
    }

    private setTouchSize(
        node: Node | null,
        minimumWidth: number,
        minimumHeight: number,
    ): void {
        const transform = node?.getComponent(UITransform);
        if (!transform) {
            return;
        }
        transform.setContentSize(
            Math.max(transform.width, minimumWidth),
            Math.max(transform.height, minimumHeight),
        );
    }

    private setX(node: Node | null, x: number): void {
        if (!node) {
            return;
        }
        const base = this.initialPositionOf(node);
        node.setPosition(x, base.y, base.z);
    }

    private initialPositionOf(node: Node | null): { x: number; y: number; z: number } {
        if (!node) {
            return { x: 0, y: 0, z: 0 };
        }
        const cached = this.initialPositions.get(node);
        if (cached) {
            return cached;
        }
        const position = {
            x: node.position.x,
            y: node.position.y,
            z: node.position.z,
        };
        this.initialPositions.set(node, position);
        return position;
    }

    private halfWidthOf(node: Node | null): number {
        return (node?.getComponent(UITransform)?.width ?? 0) / 2;
    }

    bindFireButton(): void {
        this.bindPressFeedback(this.fireButton, 0.9);
        this.fireButton?.on(Node.EventType.TOUCH_START, () => {
            this.fireHeld = true;
        });
        this.fireButton?.on(Node.EventType.TOUCH_END, () => {
            this.fireHeld = false;
        });
        this.fireButton?.on(Node.EventType.TOUCH_CANCEL, () => {
            this.fireHeld = false;
        });
    }

    isFireHeld(): boolean {
        return this.fireHeld;
    }

    setStats(stats: WarHudStats, deltaSeconds = 0): void {
        const title = stats.mode === 'CAMPAIGN'
            ? '装甲战争 // P0 CAMPAIGN'
            : stats.mode === 'MISSION'
                ? '装甲战争 // MISSION'
                : '装甲战争 // WAR TEST';
        if (title !== this.lastTitle) {
            this.lastTitle = title;
            this.setLabel(this.titleLabel, title);
        }
        const wave = stats.mode === 'CAMPAIGN'
            ? `  第 ${stats.waveNumber}/${stats.waveCount} 波`
            : stats.mode === 'MISSION'
                ? `  任务 ${stats.waveNumber}/${stats.waveCount}`
                : '';
        const summary = `玩家 ${stats.playerAlive}    电脑 ${stats.enemyAlive}${wave}`;
        if (summary !== this.lastStats) {
            this.lastStats = summary;
            this.setLabel(this.statsLabel, summary);
        }
        if (this.formationButton) {
            this.formationButton.active = stats.mode !== 'MISSION';
        }
        if (this.hangarButton) {
            this.hangarButton.active = false;
        }
        if (this.mainButton) {
            this.mainButton.active = false;
        }
        if (this.pauseMenu) {
            this.pauseMenu.active = stats.paused;
        }
        if (!stats.paused && this.pauseConfirmTarget) {
            this.resetPauseConfirm();
        }
        const showTelemetry = stats.mode !== 'STRESS'
            && stats.commanderHp !== undefined;
        if (showTelemetry !== this.telemetryMode) {
            this.telemetryMode = showTelemetry;
            const debugPanel = this.node.getChildByName('DebugPanel');
            debugPanel?.getComponent(UITransform)?.setContentSize(
                showTelemetry ? 380 : 228,
                showTelemetry ? 128 : 104,
            );
            this.debugLabel?.node.getComponent(UITransform)?.setContentSize(
                showTelemetry ? 350 : 200,
                showTelemetry ? 68 : 84,
            );
            this.debugLabel?.node.setPosition(
                0,
                showTelemetry ? 22 : -4,
                0,
            );
            if (this.debugLabel) {
                this.debugLabel.fontSize = showTelemetry ? 14 : 11;
                this.debugLabel.lineHeight = showTelemetry ? 19 : 14;
            }
            this.configureTelemetryBars(showTelemetry);
            this.lastDebug = '';
            this.laidOutWidth = 0;
            this.layoutForViewport();
        }
        const milestoneCount = stats.milestoneCount ?? 0;
        if (
            this.lastMilestoneCount >= 0
            && milestoneCount > this.lastMilestoneCount
        ) {
            this.milestoneFlashSeconds = 1.2;
        }
        this.lastMilestoneCount = milestoneCount;
        this.milestoneFlashSeconds = Math.max(
            0,
            this.milestoneFlashSeconds - deltaSeconds,
        );
        if (this.debugLabel) {
            this.debugLabel.color = this.milestoneFlashSeconds > 0
                ? new Color(255, 220, 120, 255)
                : new Color(206, 228, 239, 255);
        }
        this.debugRefreshElapsed += deltaSeconds;
        if (this.debugRefreshElapsed >= 0.25) {
            this.debugRefreshElapsed = 0;
            const debug = showTelemetry
                ? this.commanderTelemetry(stats)
                : [
                    `FPS ${stats.fps.toFixed(1)}  DRAW ${stats.drawCalls}  TICK ${stats.tick}`,
                    `TIME ${stats.elapsedSeconds.toFixed(1)}s  SPEED ${stats.speed}x${stats.paused ? '  PAUSED' : ''}`,
                    `PROJECTILES ${stats.projectileCount}`,
                    `POOL PROJ FREE ${stats.projectilePoolFree}  FX ${stats.effectPoolActive}/${stats.effectPoolActive + stats.effectPoolFree}`,
                ].join('\n');
            if (debug !== this.lastDebug) {
                this.lastDebug = debug;
                this.setLabel(this.debugLabel, debug);
            }
            if (showTelemetry) {
                this.updateTelemetryBars(stats);
            }
        }
        const pause = stats.paused ? '继续' : '暂停';
        if (pause !== this.lastPause) {
            this.lastPause = pause;
            this.setLabel(this.pauseLabel, pause);
        }
        const speed = `${stats.speed}x`;
        if (speed !== this.lastSpeed) {
            this.lastSpeed = speed;
            this.setLabel(this.speedLabel, speed);
        }
        const manual = stats.manualControl ? '手动' : '自动';
        if (manual !== this.lastManual) {
            this.lastManual = manual;
            this.setLabel(this.manualLabel, manual);
        }
        const formation = {
            FOLLOW: '跟随',
            FOCUS: '集火',
            HOLD: '驻守',
            RALLY: '集结',
        }[stats.formationCommand];
        if (formation !== this.lastFormation) {
            this.lastFormation = formation;
            this.setLabel(this.formationLabel, formation);
        }
        const fire = stats.manualControl ? '开火' : '自动';
        if (fire !== this.lastFire) {
            this.lastFire = fire;
            this.setLabel(this.fireLabel, fire);
        }
    }

    setStatus(text: string): void {
        if (text !== this.lastStatus) {
            this.lastStatus = text;
            this.setLabel(this.statusLabel, text);
        }
    }

    private configureTelemetryBars(showTelemetry: boolean): void {
        if (!this.telemetryBars) {
            const debugPanel = this.node.getChildByName('DebugPanel');
            if (!debugPanel) {
                return;
            }
            const root = new Node('TelemetryBars');
            root.layer = debugPanel.layer;
            root.parent = debugPanel;
            root.setPosition(0, 0, 0);
            root.addComponent(UITransform).setContentSize(340, 64);
            this.telemetryBars = root;
            this.telemetryHpBar = this.createTelemetryBar(root, 'HpBar', -24);
            this.telemetryEnergyBar = this.createTelemetryBar(
                root,
                'EnergyBar',
                -48,
            );
        }
        this.telemetryBars.active = showTelemetry;
    }

    private createTelemetryBar(
        parent: Node,
        name: string,
        y: number,
    ): Graphics {
        const node = new Node(name);
        node.layer = parent.layer;
        node.parent = parent;
        node.setPosition(0, y, 0);
        node.addComponent(UITransform).setContentSize(340, 10);
        return node.addComponent(Graphics);
    }

    private updateTelemetryBars(stats: WarHudStats): void {
        const hpRatio = clamp01(
            (stats.commanderHp ?? 0)
                / Math.max(1, stats.commanderMaxHp ?? 1),
        );
        const energyRatio = stats.commanderEnergy === undefined
            ? 0
            : clamp01(
                stats.commanderEnergy
                    / Math.max(1, stats.commanderMaxEnergy ?? 1),
            );
        this.drawTelemetryBar(
            this.telemetryHpBar,
            hpRatio,
            hpRatio <= 0.35
                ? new Color(239, 116, 82, 255)
                : new Color(103, 224, 153, 255),
        );
        this.drawTelemetryBar(
            this.telemetryEnergyBar,
            energyRatio,
            energyRatio <= 0.15
                ? new Color(247, 170, 78, 255)
                : new Color(93, 207, 242, 255),
        );
    }

    private drawTelemetryBar(
        graphics: Graphics | null,
        ratio: number,
        fillColor: Color,
    ): void {
        if (!graphics) {
            return;
        }
        graphics.clear();
        graphics.fillColor = new Color(5, 15, 22, 235);
        graphics.rect(-170, -5, 340, 10);
        graphics.fill();
        graphics.fillColor = fillColor;
        const width = Math.max(2, 340 * clamp01(ratio));
        graphics.rect(-170, -5, width, 10);
        graphics.fill();
        graphics.lineWidth = 1;
        graphics.strokeColor = new Color(111, 166, 187, 180);
        graphics.rect(-170, -5, 340, 10);
        graphics.stroke();
    }

    private commanderTelemetry(stats: WarHudStats): string {
        const hp = Math.ceil(stats.commanderHp ?? 0);
        const maxHp = Math.max(1, stats.commanderMaxHp ?? 1);
        const shield = (stats.commanderShield ?? 0) > 0
            ? ` 护盾 ${Math.ceil(stats.commanderShield ?? 0)}`
            : '';
        const energy = stats.commanderEnergy === undefined
            ? '无'
            : `${Math.ceil(stats.commanderEnergy)} / `
                + `${Math.ceil(stats.commanderMaxEnergy ?? 0)}`
                + ` · 回能 ${(stats.commanderEnergyRegen ?? 0).toFixed(1)}`;
        const facing = {
            FRONT: '正面',
            SIDE: '侧面',
            REAR: '背面',
        }[stats.commanderIncomingFacing ?? 'SIDE'];
        return [
            `耐久 ${hp} / ${maxHp}${shield}`,
            `能量 ${energy}`,
            `里程碑 ${stats.milestoneCount ?? 0}/${stats.milestoneTotal ?? 4}`
                + ` · 最近受击 ${facing}`,
        ].join('\n');
    }

    setResult(result: BattleResultModel | null): void {
        if (!this.resultPanel || !this.resultLabel) {
            return;
        }
        const visible = Boolean(result);
        if (this.resultPanel.active !== visible) {
            this.resultPanel.active = visible;
        }
        if (!result) {
            return;
        }
        const title = result.winner === 'PLAYER'
            ? '玩家方胜利'
            : result.winner === 'ENEMY'
                ? '电脑方胜利'
                : '平局';
        const text = [
            title,
            result.reason,
            `用时 ${result.durationSeconds.toFixed(1)} 秒`,
            `击杀  玩家 ${result.playerKills}  /  电脑 ${result.enemyKills}`,
        ].join('\n');
        if (text !== this.lastResult) {
            this.lastResult = text;
            this.resultLabel.string = text;
        }
    }

    private bindPressFeedback(node: Node | null, pressedScale = 0.94): void {
        if (!node) {
            return;
        }
        const reset = () => node.setScale(1, 1, 1);
        node.on(Node.EventType.TOUCH_START, () => {
            node.setScale(pressedScale, pressedScale, 1);
        });
        node.on(Node.EventType.TOUCH_END, reset);
        node.on(Node.EventType.TOUCH_CANCEL, reset);
    }

    private setLabel(label: Label | null, text: string): void {
        if (label && label.string !== text) {
            label.string = text;
        }
    }
}
