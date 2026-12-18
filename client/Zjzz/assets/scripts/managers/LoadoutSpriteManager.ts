import { resources, SpriteFrame } from 'cc';

type SpriteCallback = (frame: SpriteFrame | null) => void;

const frames = new Map<string, SpriteFrame>();
const failed = new Set<string>();
const waiting = new Map<string, SpriteCallback[]>();

/**
 * 两槽位装备的正式 SpriteFrame 缓存。
 * 路径来自 loadout.p0.json，不拼接旧六部位目录。
 */
export function loadLoadoutSprite(
    resourcePath: string,
    callback: SpriteCallback,
): void {
    const cached = frames.get(resourcePath);
    if (cached) {
        callback(cached);
        return;
    }
    if (failed.has(resourcePath)) {
        callback(null);
        return;
    }
    const callbacks = waiting.get(resourcePath);
    if (callbacks) {
        callbacks.push(callback);
        return;
    }
    waiting.set(resourcePath, [callback]);
    resources.load(
        `${resourcePath}/spriteFrame`,
        SpriteFrame,
        (error, asset) => {
            const registered = waiting.get(resourcePath) ?? [];
            waiting.delete(resourcePath);
            if (error || !asset) {
                failed.add(resourcePath);
                console.warn(`[LoadoutSprite] 无法加载装备图：${resourcePath}`, error);
                registered.forEach((resolve) => resolve(null));
                return;
            }
            frames.set(resourcePath, asset);
            registered.forEach((resolve) => resolve(asset));
        },
    );
}
