import {
    AudioClip,
    AudioSource,
    Node,
    resources,
} from 'cc';
import { BattleEventModel } from '../models/BattleEventModel';
import { WeaponKind } from '../models/WeaponModel';
import { WeaponCatalog } from '../managers/WeaponCatalog';

const KINDS: readonly WeaponKind[] = [
    'BULLET',
    'SHELL',
    'MISSILE',
    'LASER',
    'ENERGY',
    'FLAME',
];

const MINIMUM_INTERVAL_MS: Record<WeaponKind, number> = {
    BULLET: 70,
    SHELL: 90,
    MISSILE: 110,
    LASER: 130,
    ENERGY: 90,
    FLAME: 100,
};

/**
 * 武器开火音效。按武器类型限频，避免大规模交战时叠音和音频节点激增。
 */
export class WeaponAudioView {
    private readonly source: AudioSource;
    private readonly clips = new Map<WeaponKind, AudioClip>();
    private readonly lastPlayed = new Map<WeaponKind, number>();
    private lastAnyPlayedAt = 0;

    constructor(parent: Node) {
        const node = new Node('WeaponAudio');
        node.layer = parent.layer;
        node.parent = parent;
        this.source = node.addComponent(AudioSource);
        this.source.playOnAwake = false;
    }

    async initialize(): Promise<void> {
        await Promise.all(KINDS.map(async (kind) => {
            const definition = WeaponCatalog.get(kind);
            try {
                const clip = await this.loadClip(definition.soundPath);
                this.clips.set(kind, clip);
            } catch (error) {
                console.warn(`[WarTest] 武器音效加载失败：${definition.soundPath}`, error);
            }
        }));
    }

    play(event: BattleEventModel): void {
        if (event.type !== 'MUZZLE' || !event.weaponKind) {
            return;
        }
        const kind = event.weaponKind;
        const clip = this.clips.get(kind);
        if (!clip) {
            return;
        }
        const now = Date.now();
        if (now - this.lastAnyPlayedAt < 42) {
            return;
        }
        if (now - (this.lastPlayed.get(kind) ?? 0) < MINIMUM_INTERVAL_MS[kind]) {
            return;
        }
        this.lastAnyPlayedAt = now;
        this.lastPlayed.set(kind, now);
        const definition = WeaponCatalog.get(kind);
        const factionVolume = event.faction === 'PLAYER' ? 1 : 0.62;
        this.source.playOneShot(clip, definition.soundVolume * factionVolume);
    }

    private loadClip(path: string): Promise<AudioClip> {
        return new Promise<AudioClip>((resolve, reject) => {
            resources.load(path, AudioClip, (error, clip) => {
                if (error || !clip) {
                    reject(error ?? new Error(`音频加载失败：${path}`));
                    return;
                }
                resolve(clip);
            });
        });
    }
}
