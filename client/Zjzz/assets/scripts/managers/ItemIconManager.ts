import { resources, SpriteFrame } from 'cc';

type IconCallback = (frame: SpriteFrame | null) => void;

const frames = new Map<string, SpriteFrame>();
const failed = new Set<string>();
const waiting = new Map<string, IconCallback[]>();

export function itemIconPath(icon: string): string {
    return `ui/ItemIcons/${icon}/spriteFrame`;
}

/**
 * 按物品配置中的 icon 字段加载透明底 SpriteFrame。
 * 同一图标只请求一次，重复请求共享加载结果。
 */
export function loadItemIcon(icon: string, callback: IconCallback): void {
    const cached = frames.get(icon);
    if (cached) {
        callback(cached);
        return;
    }
    if (failed.has(icon)) {
        callback(null);
        return;
    }
    const callbacks = waiting.get(icon);
    if (callbacks) {
        callbacks.push(callback);
        return;
    }
    waiting.set(icon, [callback]);
    resources.load(
        itemIconPath(icon),
        SpriteFrame,
        (error, asset) => {
            const registered = waiting.get(icon) ?? [];
            waiting.delete(icon);
            if (error || !asset) {
                failed.add(icon);
                console.warn(`[ItemIcon] 无法加载正式图标：${icon}`, error);
                registered.forEach((resolve) => resolve(null));
                return;
            }
            frames.set(icon, asset);
            registered.forEach((resolve) => resolve(asset));
        },
    );
}
