/**
 * 把设备帧时间累计成固定逻辑帧，暂停和倍速不影响单次逻辑步长。
 */
export class FixedStepClock {
    private accumulator = 0;
    private paused = false;
    private speed = 1;

    constructor(
        readonly stepSeconds = 1 / 15,
        private readonly maxFrameDelta = 0.1,
        private readonly maxStepsPerFrame = 8,
    ) {}

    get isPaused(): boolean {
        return this.paused;
    }

    get timeScale(): number {
        return this.speed;
    }

    setPaused(paused: boolean): void {
        this.paused = paused;
    }

    togglePaused(): void {
        this.paused = !this.paused;
    }

    setSpeed(speed: number): void {
        this.speed = Math.max(0.25, Math.min(4, speed));
    }

    advance(deltaSeconds: number): number {
        if (this.paused) {
            return 0;
        }
        this.accumulator += Math.min(deltaSeconds, this.maxFrameDelta) * this.speed;
        let steps = 0;
        while (this.accumulator >= this.stepSeconds && steps < this.maxStepsPerFrame) {
            this.accumulator -= this.stepSeconds;
            steps += 1;
        }
        return steps;
    }

    reset(): void {
        this.accumulator = 0;
        this.paused = false;
        this.speed = 1;
    }
}
