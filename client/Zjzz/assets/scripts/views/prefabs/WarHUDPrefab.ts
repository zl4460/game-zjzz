import {
    _decorator,
    Component,
    Label,
    Node,
    UITransform,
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

    private layoutForViewport(): void {
        const visibleWidth = view.getVisibleSize().width;
        if (Math.abs(visibleWidth - this.laidOutWidth) <= 0.5) {
            return;
        }
        this.laidOutWidth = visibleWidth;
        const halfWidth = visibleWidth / 2;
        const inset = 12;

        const resetHalfWidth = this.halfWidthOf(this.resetButton);
        const resetX = halfWidth - resetHalfWidth - inset;
        const resetBaseX = this.initialPositionOf(this.resetButton).x;
        const controlShift = Math.min(0, resetX - resetBaseX);
        this.shiftX(this.resetButton, controlShift);
        this.shiftX(this.speedButton, controlShift);
        this.shiftX(this.hangarButton, controlShift);
        this.shiftX(this.mainButton, controlShift);
        this.shiftX(this.pauseButton, controlShift);

        const statusPanel = this.node.getChildByName('TopStatusPanel');
        const rightControlLeft = Math.min(
            this.initialPositionOf(this.pauseButton).x
                + controlShift
                - this.halfWidthOf(this.pauseButton),
            this.initialPositionOf(this.hangarButton).x
                + controlShift
                - this.halfWidthOf(this.hangarButton),
            this.initialPositionOf(this.mainButton).x
                + controlShift
                - this.halfWidthOf(this.mainButton),
        );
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
        this.placeFromLeft(this.manualButton, halfWidth, inset);
        const manualBase = this.initialPositionOf(this.manualButton);
        const formationShift = (this.manualButton?.position.x ?? manualBase.x)
            - manualBase.x;
        this.shiftX(this.formationButton, formationShift);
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

    private shiftX(node: Node | null, offset: number): void {
        if (!node) {
            return;
        }
        const base = this.initialPositionOf(node);
        node.setPosition(base.x + offset, base.y, base.z);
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
            this.hangarButton.active = stats.paused;
        }
        if (this.mainButton) {
            this.mainButton.active = stats.paused;
        }
        const showTelemetry = stats.mode !== 'STRESS'
            && stats.commanderHp !== undefined;
        if (showTelemetry !== this.telemetryMode) {
            this.telemetryMode = showTelemetry;
            const debugPanel = this.node.getChildByName('DebugPanel');
            debugPanel?.getComponent(UITransform)?.setContentSize(
                showTelemetry ? 320 : 228,
                104,
            );
            this.debugLabel?.node.getComponent(UITransform)?.setContentSize(
                showTelemetry ? 292 : 200,
                84,
            );
            if (this.debugLabel) {
                this.debugLabel.fontSize = showTelemetry ? 13 : 11;
                this.debugLabel.lineHeight = showTelemetry ? 20 : 14;
            }
            this.lastDebug = '';
            this.laidOutWidth = 0;
            this.layoutForViewport();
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
            `${this.bar(hp, maxHp)}  ${Math.round(hp / maxHp * 100)}%`,
            `能量 ${energy}`,
            `里程碑 ${stats.milestoneCount ?? 0}/${stats.milestoneTotal ?? 4}`
                + ` · 最近受击 ${facing}`,
        ].join('\n');
    }

    private bar(value: number, maximum: number): string {
        const filled = Math.max(
            0,
            Math.min(10, Math.round(value / Math.max(1, maximum) * 10)),
        );
        let result = '';
        for (let index = 0; index < 10; index += 1) {
            result += index < filled ? '█' : '░';
        }
        return result;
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
