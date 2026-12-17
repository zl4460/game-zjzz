import { resources, SpriteFrame } from 'cc';

type SpriteCallback = (frame: SpriteFrame | null) => void;

const frames = new Map<string, SpriteFrame>();
const failed = new Set<string>();
const waiting = new Map<string, SpriteCallback[]>();

export function loadPartSprite(
    partId: string,
    callback: SpriteCallback,
): void {
    const cached = frames.get(partId);
    if (cached) {
        callback(cached);
        return;
    }
    if (failed.has(partId)) {
        callback(null);
        return;
    }
    const callbacks = waiting.get(partId);
    if (callbacks) {
        callbacks.push(callback);
        return;
    }
    waiting.set(partId, [callback]);
    resources.load(
        `ui/PartAssembly/${partId}/spriteFrame`,
        SpriteFrame,
        (error, asset) => {
            const registered = waiting.get(partId) ?? [];
            waiting.delete(partId);
            if (error || !asset) {
                failed.add(partId);
                console.warn(`[PartSprite] 无法加载装配图：${partId}`, error);
                registered.forEach((resolve) => resolve(null));
                return;
            }
            frames.set(partId, asset);
            registered.forEach((resolve) => resolve(asset));
        },
    );
}
