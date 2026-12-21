export type BattleFaction = 'PLAYER' | 'ENEMY';
export type BattleRole =
    | 'COMMANDER'
    | 'ASSAULT'
    | 'CANNON'
    | 'MISSILE'
    | 'LASER'
    | 'BOSS';
export type BattleUnitState = 'IDLE' | 'MOVE' | 'ATTACK' | 'DEAD';

import {
    UnitWeaponModel,
    WeaponDefinition,
    WeaponKind,
    WeaponMountSlot,
} from './WeaponModel';
import { BlueprintSelection } from './BlueprintModel';
import {
    emptySlotMilestoneTiers,
    SlotMilestoneTiers,
} from './SlotMilestoneModel';
import { LoadoutCombatModel } from './LoadoutCombatModel';

export interface BattlePoint {
    x: number;
    y: number;
}

/**
 * 一个战场单位的纯数据模型。
 * 不依赖 Cocos 节点、渲染或输入。
 */
export class BattleUnitModel {
    readonly id: string;
    readonly faction: BattleFaction;
    readonly role: BattleRole;
    readonly displayName: string;
    readonly maxHp: number;
    readonly armor: number;
    readonly attack: number;
    readonly attackRange: number;
    readonly moveSpeed: number;
    readonly aggroRange: number;
    readonly attackInterval: number;
    readonly radius: number;
    readonly routeId: string | null;
    readonly homePoint: BattlePoint | null;
    readonly leashDistance: number | null;
    readonly weapons: readonly UnitWeaponModel[];
    readonly appearance: BlueprintSelection | null;
    readonly loadoutCombat: LoadoutCombatModel | null;
    readonly structureId: string | null;
    readonly muzzleOffsets: Partial<Record<WeaponKind, BattlePoint>>;
    readonly hitOffset: BattlePoint;
    readonly milestones: SlotMilestoneTiers;

    position: BattlePoint;
    facingRadians = 0;
    hp: number;
    cooldown: number;
    targetId: string | null = null;
    state: BattleUnitState = 'IDLE';
    hitFlashSeconds = 0;
    actionLockSeconds = 0;
    kills = 0;
    routeWaypointIndex = 0;
    shield = 0;
    shieldSeconds = 0;
    supportPulseSeconds = 0;
    primaryShotCount = 0;
    secondaryShotCount = 0;
    lowerMoveChargeSeconds = 0;
    lowerChargedShotReady = false;
    emergencyShieldUsed = false;

    constructor(config: {
        id: string;
        faction: BattleFaction;
        role: BattleRole;
        displayName: string;
        x: number;
        y: number;
        maxHp: number;
        armor: number;
        attack: number;
        attackRange: number;
        moveSpeed: number;
        aggroRange: number;
        attackInterval: number;
        radius: number;
        routeId?: string;
        homePoint?: BattlePoint;
        leashDistance?: number;
        initialCooldown?: number;
        weapons?: readonly WeaponDefinition[];
        weaponSlots?: readonly (WeaponMountSlot | null)[];
        appearance?: BlueprintSelection;
        loadoutCombat?: LoadoutCombatModel;
        structureId?: string;
        muzzleOffsets?: Partial<Record<WeaponKind, BattlePoint>>;
        hitOffset?: BattlePoint;
        milestones?: Partial<SlotMilestoneTiers>;
    }) {
        this.id = config.id;
        this.faction = config.faction;
        this.role = config.role;
        this.displayName = config.displayName;
        this.position = { x: config.x, y: config.y };
        this.maxHp = config.maxHp;
        this.hp = config.maxHp;
        this.armor = config.armor;
        this.attack = config.attack;
        this.attackRange = config.weapons?.length
            ? Math.max(...config.weapons.map((weapon) => weapon.attackRange))
            : config.attackRange;
        this.moveSpeed = config.moveSpeed;
        this.aggroRange = config.aggroRange;
        this.attackInterval = config.attackInterval;
        this.cooldown = config.initialCooldown ?? Math.random() * config.attackInterval;
        this.radius = config.radius;
        this.routeId = config.routeId ?? null;
        this.homePoint = config.homePoint ? { ...config.homePoint } : null;
        this.leashDistance = config.leashDistance && config.leashDistance > 0
            ? config.leashDistance
            : null;
        this.weapons = (config.weapons ?? []).map(
            (weapon, index) => new UnitWeaponModel(
                weapon,
                (config.initialCooldown ?? 0) + index * 0.12,
                config.weaponSlots?.[index] ?? null,
            ),
        );
        this.milestones = {
            ...emptySlotMilestoneTiers(),
            ...(config.milestones ?? {}),
        };
        this.appearance = config.appearance
            ? { ...config.appearance }
            : null;
        this.loadoutCombat = config.loadoutCombat ?? null;
        this.structureId = config.structureId ?? null;
        const muzzleOffsets: Partial<Record<WeaponKind, BattlePoint>> = {};
        for (const kind of Object.keys(config.muzzleOffsets ?? {}) as WeaponKind[]) {
            const point = config.muzzleOffsets?.[kind];
            if (point) {
                muzzleOffsets[kind] = { ...point };
            }
        }
        this.muzzleOffsets = muzzleOffsets;
        this.hitOffset = config.hitOffset
            ? { ...config.hitOffset }
            : { x: 0, y: 0 };
    }

    get alive(): boolean {
        return this.state !== 'DEAD';
    }

    get isCommander(): boolean {
        return this.role === 'COMMANDER' || this.role === 'BOSS';
    }

    get isBoss(): boolean {
        return this.role === 'BOSS';
    }

    get isStructure(): boolean {
        return this.structureId !== null;
    }

    get actionLocked(): boolean {
        return this.actionLockSeconds > 0;
    }

    get weaponKinds(): readonly WeaponKind[] {
        return this.weapons.map((weapon) => weapon.definition.kind);
    }

    weaponsOfType(kind: WeaponKind): readonly UnitWeaponModel[] {
        return this.weapons.filter((weapon) => weapon.definition.kind === kind);
    }

    tickWeapons(
        deltaSeconds: number,
        weaponHasTarget = false,
    ): void {
        this.loadoutCombat?.tick(deltaSeconds, weaponHasTarget);
        for (const weapon of this.weapons) {
            weapon.tick(deltaSeconds);
        }
    }

    distanceTo(other: BattlePoint | BattleUnitModel): number {
        const point = other instanceof BattleUnitModel ? other.position : other;
        return Math.hypot(this.position.x - point.x, this.position.y - point.y);
    }

    faceTowards(point: BattlePoint): void {
        if (this.loadoutCombat) {
            this.loadoutCombat.aimAt(this.position, point);
            return;
        }
        this.facingRadians = Math.atan2(
            point.y - this.position.y,
            point.x - this.position.x,
        );
    }

    setMoveFacing(directionX: number, directionY: number): void {
        if (this.loadoutCombat) {
            if (this.loadoutCombat.setMovementVector(directionX, directionY)) {
                this.facingRadians = this.loadoutCombat.bodyFacingRadians;
            }
            return;
        }
        this.facingRadians = Math.atan2(directionY, directionX);
    }

    muzzlePoint(kind: WeaponKind): BattlePoint {
        if (this.loadoutCombat) {
            return this.loadoutCombat.muzzlePoint(this.position);
        }
        return this.offsetToWorld(this.muzzleOffsets[kind] ?? {
            x: this.radius + 4,
            y: 0,
        });
    }

    hitPoint(): BattlePoint {
        return this.offsetToWorld(this.hitOffset);
    }

    private offsetToWorld(offset: BattlePoint): BattlePoint {
        const cosine = Math.cos(this.facingRadians);
        const sine = Math.sin(this.facingRadians);
        return {
            x: this.position.x + offset.x * cosine - offset.y * sine,
            y: this.position.y + offset.x * sine + offset.y * cosine,
        };
    }
}
