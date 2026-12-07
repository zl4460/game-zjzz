import {
    BattleFaction,
    BattlePoint,
    BattleRole,
} from '../models/BattleUnitModel';
import { WeaponKind } from '../models/WeaponModel';

export interface UnitCombatProfile {
    muzzles: Partial<Record<WeaponKind, BattlePoint>>;
    hitPoint: BattlePoint;
}

export interface UnitCombatConfig {
    version: string;
    commanders: Record<BattleFaction, UnitCombatProfile>;
    minions: Partial<Record<BattleRole, UnitCombatProfile>>;
    boss: UnitCombatProfile;
}

const DEFAULT_PROFILE: UnitCombatProfile = {
    muzzles: {},
    hitPoint: { x: 0, y: 0 },
};

const DEFAULT_CONFIG: UnitCombatConfig = {
    version: 'fallback',
    commanders: {
        PLAYER: DEFAULT_PROFILE,
        ENEMY: DEFAULT_PROFILE,
    },
    minions: {},
    boss: DEFAULT_PROFILE,
};

export class UnitCombatConfigStore {
    private static current: UnitCombatConfig = DEFAULT_CONFIG;
    private static loaded = false;

    static get active(): UnitCombatConfigStore {
        return new UnitCombatConfigStore();
    }

    static replace(config: UnitCombatConfig): void {
        validate(config);
        this.current = config;
        this.loaded = true;
    }

    profile(role: BattleRole, faction: BattleFaction): UnitCombatProfile {
        if (role === 'COMMANDER') {
            return UnitCombatConfigStore.current.commanders[faction];
        }
        if (role === 'BOSS') {
            return UnitCombatConfigStore.current.boss;
        }
        return UnitCombatConfigStore.current.minions[role] ?? DEFAULT_PROFILE;
    }

    get version(): string {
        return UnitCombatConfigStore.current.version;
    }

    get isLoaded(): boolean {
        return UnitCombatConfigStore.loaded;
    }
}

function validate(config: UnitCombatConfig): void {
    if (!config.version || !config.commanders || !config.minions || !config.boss) {
        throw new Error('单位战斗配置字段不完整');
    }
    for (const faction of ['PLAYER', 'ENEMY'] as const) {
        validateProfile(config.commanders[faction], `commanders.${faction}`);
    }
    for (const role of ['ASSAULT', 'CANNON', 'MISSILE', 'LASER'] as const) {
        validateProfile(config.minions[role], `minions.${role}`);
    }
    validateProfile(config.boss, 'boss');
}

function validateProfile(profile: UnitCombatProfile | undefined, path: string): void {
    if (!profile || !profile.muzzles || !isPoint(profile.hitPoint)) {
        throw new Error(`单位战斗配置无效：${path}`);
    }
    for (const kind of Object.keys(profile.muzzles) as WeaponKind[]) {
        if (!kind || !isPoint(profile.muzzles[kind])) {
            throw new Error(`单位武器坐标无效：${path}.${kind}`);
        }
    }
}

function isPoint(point: BattlePoint | undefined): point is BattlePoint {
    return Boolean(
        point
        && Number.isFinite(point.x)
        && Number.isFinite(point.y),
    );
}
