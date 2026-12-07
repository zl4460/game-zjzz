import {
    JsonAsset,
    resources,
} from 'cc';

export type AnimationGroup = 'hero' | 'soldier' | 'bullet' | 'bullet_effect';
export type AnimationState = 'idle' | 'move' | 'attack';
export type AnimationFrameMode = 'static' | 'indexed';

export interface AnimationClipConfig {
    frames: number[];
    fps: number;
    loop: boolean;
}

export interface TextureFrameLayout {
    width: number;
    height: number;
    sourceWidth: number;
    sourceHeight: number;
    offsetX: number;
    offsetY: number;
}

export interface AnimationEntryConfig {
    frameMode?: AnimationFrameMode;
    states: Record<AnimationState, AnimationClipConfig>;
    textures?: Record<string, TextureFrameLayout>;
}

export interface AnimationCatalogConfig {
    version: string;
    defaultState: AnimationState;
    frameMode: AnimationFrameMode;
    animations: Record<string, AnimationEntryConfig>;
}

const CONFIG_PATH: Record<AnimationGroup, string> = {
    hero: 'ui/hero/hero_animations',
    soldier: 'ui/soldier/soldier_animations',
    bullet: 'ui/bullet/bullet_animations',
    bullet_effect: 'ui/bullet_effect/bullet_effect_animations',
};

const GROUP_PATH: Record<AnimationGroup, string> = {
    hero: 'ui/hero',
    soldier: 'ui/soldier',
    bullet: 'ui/bullet',
    bullet_effect: 'ui/bullet_effect',
};

/**
 * 英雄、小兵、子弹和特效动画配置的统一入口。
 */
export class AnimationCatalogManager {
    private static current: AnimationCatalogManager | null = null;
    private readonly catalogs = new Map<AnimationGroup, AnimationCatalogConfig>();

    static get active(): AnimationCatalogManager {
        if (!this.current) {
            throw new Error('动画配置尚未加载');
        }
        return this.current;
    }

    static async loadAll(): Promise<AnimationCatalogManager> {
        const manager = new AnimationCatalogManager();
        const groups: AnimationGroup[] = [
            'hero',
            'soldier',
            'bullet',
            'bullet_effect',
        ];
        await Promise.all(groups.map(async (group) => {
            const config = await manager.loadConfig(CONFIG_PATH[group]);
            manager.validate(group, config);
            manager.catalogs.set(group, config);
        }));
        this.current = manager;
        return manager;
    }

    entry(group: AnimationGroup, key: string): AnimationEntryConfig {
        const config = this.catalogs.get(group);
        const entry = config?.animations[key];
        if (!config || !entry) {
            throw new Error(`动画配置缺少 ${group}.${key}`);
        }
        return entry;
    }

    frameIndices(
        group: AnimationGroup,
        key: string,
        state: AnimationState = 'idle',
    ): readonly number[] {
        const config = this.catalogs.get(group);
        const entry = this.entry(group, key);
        return entry.states[state]?.frames
            ?? entry.states[config?.defaultState ?? 'idle'].frames;
    }

    framePath(
        group: AnimationGroup,
        key: string,
        state: AnimationState = 'idle',
        offset = 0,
    ): string {
        const config = this.catalogs.get(group);
        const entry = this.entry(group, key);
        const frames = this.frameIndices(group, key, state);
        const frame = frames[Math.max(0, Math.min(frames.length - 1, offset))];
        const mode = entry.frameMode ?? config?.frameMode ?? 'indexed';
        const stem = mode === 'static' ? key : `${key}_${frame}`;
        return `${GROUP_PATH[group]}/${stem}/spriteFrame`;
    }

    frameAt(
        group: AnimationGroup,
        key: string,
        state: AnimationState,
        elapsedSeconds: number,
    ): { frame: number; path: string; layout: TextureFrameLayout | null } {
        const entry = this.entry(group, key);
        const clip = entry.states[state]
            ?? entry.states[this.catalogs.get(group)?.defaultState ?? 'idle'];
        const frameOffset = Math.floor(Math.max(0, elapsedSeconds) * clip.fps);
        const index = clip.loop
            ? frameOffset % clip.frames.length
            : Math.min(clip.frames.length - 1, frameOffset);
        return {
            frame: clip.frames[index],
            path: this.framePath(group, key, state, index),
            layout: this.textureLayout(group, key, clip.frames[index]),
        };
    }

    textureLayout(
        group: AnimationGroup,
        key: string,
        frame = 0,
    ): TextureFrameLayout | null {
        return this.entry(group, key).textures?.[String(frame)] ?? null;
    }

    private loadConfig(path: string): Promise<AnimationCatalogConfig> {
        return new Promise<AnimationCatalogConfig>((resolve, reject) => {
            resources.load(path, JsonAsset, (error, asset) => {
                if (error || !asset) {
                    reject(error ?? new Error(`动画配置加载失败：${path}`));
                    return;
                }
                resolve(asset.json as unknown as AnimationCatalogConfig);
            });
        });
    }

    private validate(group: AnimationGroup, config: AnimationCatalogConfig): void {
        if (!config.version || !config.defaultState || !config.frameMode) {
            throw new Error(`动画配置字段不完整：${group}`);
        }
        for (const key of Object.keys(config.animations)) {
            const entry = config.animations[key];
            for (const state of ['idle', 'move', 'attack'] as const) {
                const clip = entry.states[state];
                if (!clip || clip.frames.length === 0 || clip.fps <= 0) {
                    throw new Error(`动画状态无效：${group}.${key}.${state}`);
                }
                for (const frame of clip.frames) {
                    if (!Number.isInteger(frame) || frame < 0) {
                        throw new Error(`动画帧序号无效：${group}.${key}.${state}`);
                    }
                    if (!entry.textures?.[String(frame)]) {
                        throw new Error(
                            `动画帧缺少裁切布局：${group}.${key}.${state}.${frame}`,
                        );
                    }
                }
            }
        }
    }
}
