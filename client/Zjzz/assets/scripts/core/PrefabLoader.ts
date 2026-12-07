import {
    instantiate,
    Node,
    Prefab,
    resources,
} from 'cc';

const cache = new Map<string, Prefab>();
const pending = new Map<string, Promise<Prefab>>();

/**
 * 从 resources 加载并缓存预制体，避免重复读取。
 */
export function loadPrefab(path: string): Promise<Prefab> {
    const cached = cache.get(path);
    if (cached) {
        return Promise.resolve(cached);
    }
    const loading = pending.get(path);
    if (loading) {
        return loading;
    }
    const promise = new Promise<Prefab>((resolve, reject) => {
        resources.load(path, Prefab, (error, prefab) => {
            pending.delete(path);
            if (error || !prefab) {
                reject(error ?? new Error(`预制体加载失败：${path}`));
                return;
            }
            cache.set(path, prefab);
            resolve(prefab);
        });
    });
    pending.set(path, promise);
    return promise;
}

/**
 * 加载并实例化指定预制体。
 */
export async function instantiatePrefab(path: string): Promise<Node> {
    return instantiate(await loadPrefab(path));
}
