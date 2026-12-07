/**
 * 通用对象池。
 * 对象释放后保留在池内，超过容量时交给可选的销毁函数。
 */
export class ObjectPool<T> {
    private readonly free: T[] = [];
    private createdCount = 0;

    constructor(
        private readonly factory: () => T,
        readonly capacity = 256,
        private readonly destroyer?: (item: T) => void,
    ) {}

    get size(): number {
        return this.free.length;
    }

    get created(): number {
        return this.createdCount;
    }

    prewarm(count: number): void {
        const target = Math.min(count, this.capacity);
        while (this.free.length < target) {
            this.free.push(this.factory());
            this.createdCount += 1;
        }
    }

    acquire(): T | null {
        return this.free.pop() ?? null;
    }

    release(item: T): void {
        if (this.free.length >= this.capacity) {
            this.destroyer?.(item);
            return;
        }
        this.free.push(item);
    }

    clear(): void {
        if (this.destroyer) {
            for (const item of this.free) {
                this.destroyer(item);
            }
        }
        this.free.length = 0;
        this.createdCount = 0;
    }
}
