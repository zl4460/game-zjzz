import {
    director,
    Node,
    TiledMapAsset,
} from 'cc';
import { BattleRuntime } from '../managers/BattleRuntime';
import { FormationCommand } from '../models/SquadModel';
import { FixedStepClock } from '../utils/FixedStepClock';
import { WarTestView } from '../views/WarTestView';
import { BattleResultModel } from '../models/BattleResultModel';

const FORMATION_ORDER: readonly FormationCommand[] = [
    'FOLLOW',
    'FOCUS',
    'HOLD',
    'RALLY',
];

/**
 * WarTest 控制器。
 * 接收 UI 意图，累积固定逻辑帧，并把战斗事件和状态交给 View。
 */
export class WarTestController {
    private readonly clock = new FixedStepClock();
    private readonly view: WarTestView;
    private smoothedFps = 60;
    private ready = false;
    private manualControl = true;
    private completedResult: BattleResultModel | null = null;
    private pendingExit: 'Hangar' | 'Main' | null = null;

    constructor(
        root: Node,
        private readonly battle: BattleRuntime,
        private readonly onResult: ((
            result: BattleResultModel,
            waveReached: number,
            bossDefeated: boolean,
        ) => Promise<string | null> | string | null) | null = null,
        private readonly tiledMapAsset?: TiledMapAsset,
    ) {
        this.view = new WarTestView(root, {
            togglePause: () => this.togglePause(),
            toggleSpeed: () => this.toggleSpeed(),
            toggleControl: () => this.toggleControl(),
            cycleFormation: () => this.cycleFormation(),
            reset: () => this.reset(),
            openHangar: () => {
                this.requestExit('Hangar');
            },
            openMain: () => {
                this.requestExit('Main');
            },
        }, battle.stage, tiledMapAsset);
    }

    async initialize(): Promise<void> {
        await this.view.initialize();
        this.ready = true;
        this.syncView(0);
    }

    update(deltaSeconds: number): void {
        if (!this.ready) {
            return;
        }
        if (deltaSeconds > 0) {
            const instantaneous = 1 / deltaSeconds;
            this.smoothedFps = this.smoothedFps * 0.92 + instantaneous * 0.08;
        }
        const direction = this.view.getMoveDirection();
        const input = {
            moveX: direction.x,
            moveY: direction.y,
            fireHeld: this.manualControl && this.view.isFireHeld(),
        };
        const steps = this.clock.advance(deltaSeconds);
        for (let index = 0; index < steps; index += 1) {
            const events = this.battle.update(
                this.clock.stepSeconds,
                input,
                this.manualControl,
            );
            this.view.consumeEvents(events);
        }
        this.syncView(deltaSeconds);
        this.handleResult();
    }

    togglePause(): void {
        this.pendingExit = null;
        this.view.setExitPrompt(null);
        this.clock.togglePaused();
        this.syncView(0);
    }

    toggleSpeed(): void {
        this.clock.setSpeed(this.clock.timeScale === 1 ? 2 : 1);
        this.syncView(0);
    }

    toggleControl(): void {
        this.manualControl = !this.manualControl;
        this.syncView(0);
    }

    cycleFormation(): void {
        if (this.battle.battlefield.mode === 'MISSION') {
            return;
        }
        const currentIndex = FORMATION_ORDER.indexOf(this.battle.formationCommand);
        const next = FORMATION_ORDER[(currentIndex + 1) % FORMATION_ORDER.length];
        this.battle.setFormationCommand(next);
        this.syncView(0);
    }

    reset(): void {
        this.pendingExit = null;
        this.view.setExitPrompt(null);
        this.view.reset();
        this.battle.reset();
        this.clock.reset();
        this.completedResult = null;
        this.syncView(0);
    }

    private requestExit(destination: 'Hangar' | 'Main'): void {
        if (this.battle.result || this.pendingExit === destination) {
            void director.loadScene(destination);
            return;
        }
        this.pendingExit = destination;
        this.clock.setPaused(true);
        const label = destination === 'Hangar' ? '机库' : '主城';
        this.view.setExitPrompt(
            `退出确认：再次点击“${label}”离开，本局不会结算；点击“继续”取消`,
        );
        this.syncView(0);
    }

    private handleResult(): void {
        const result = this.battle.result;
        if (!result || result === this.completedResult || !this.onResult) {
            return;
        }
        this.completedResult = result;
        const field = this.battle.battlefield;
        const waveReached = result.winner === 'PLAYER'
            ? field.waveCount
            : field.waveNumber;
        const boss = field.units.get('E-BOSS');
        this.view.setSyncStatus('正在同步战斗结算...');
        void Promise.resolve(this.onResult(
            result,
            waveReached,
            Boolean(boss && !boss.alive),
        )).then((message) => {
            if (message) {
                this.view.setSyncStatus(message);
            }
        }).catch((error: unknown) => {
            console.warn('[WarTest] 战斗结果同步失败', error);
            this.view.setSyncStatus('战斗结果同步失败，可重新打开时继续同步');
        });
    }

    private syncView(deltaSeconds: number): void {
        this.view.sync(
            this.battle.battlefield,
            deltaSeconds,
            this.smoothedFps,
            this.clock.isPaused,
            this.clock.timeScale,
            this.manualControl,
            this.battle.formationCommand,
        );
    }
}
