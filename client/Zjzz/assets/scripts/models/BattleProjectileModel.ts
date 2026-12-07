import { BattleFaction, BattlePoint } from './BattleUnitModel';
import { WeaponKind } from './WeaponModel';

export class BattleProjectileModel {
    readonly id: string;
    readonly ownerId: string;
    readonly faction: BattleFaction;
    readonly targetId: string;
    readonly origin: BattlePoint;
    readonly maxSpeed: number;
    readonly acceleration: number;
    readonly damage: number;
    readonly radius: number;
    readonly maxAge: number;
    readonly kind: WeaponKind;
    readonly weaponId: string;
    readonly homingTurnRate: number;
    readonly launchArcDuration: number;
    readonly trailInterval: number;
    readonly launchStart: BattlePoint;
    readonly launchClimbEnd: BattlePoint;
    readonly launchClimbDuration: number;
    readonly launchTargetAngle: number;
    readonly launchRiseLimit: number;

    position: BattlePoint;
    lastTargetPosition: BattlePoint;
    speed: number;
    facingRadians: number;
    launchElapsed = 0;
    launchActive: boolean;
    trailAccumulator = 0;
    damageApplied = false;
    age = 0;
    alive = true;

    constructor(config: {
        id: string;
        ownerId: string;
        faction: BattleFaction;
        targetId: string;
        x: number;
        y: number;
        targetX: number;
        targetY: number;
        speed: number;
        maxSpeed?: number;
        acceleration?: number;
        damage: number;
        radius: number;
        maxAge: number;
        kind: WeaponKind;
        weaponId: string;
        homingTurnRate: number;
        launchArcDuration?: number;
        launchArcHeight?: number;
        launchForwardDistance?: number;
        trailInterval?: number;
    }) {
        this.id = config.id;
        this.ownerId = config.ownerId;
        this.faction = config.faction;
        this.targetId = config.targetId;
        this.origin = { x: config.x, y: config.y };
        this.position = { x: config.x, y: config.y };
        this.lastTargetPosition = { x: config.targetX, y: config.targetY };
        this.speed = config.speed;
        this.maxSpeed = Math.max(config.speed, config.maxSpeed ?? config.speed);
        this.acceleration = Math.max(0, config.acceleration ?? 0);
        this.facingRadians = Math.atan2(
            config.targetY - config.y,
            config.targetX - config.x,
        );
        this.damage = config.damage;
        this.radius = config.radius;
        this.maxAge = config.maxAge;
        this.kind = config.kind;
        this.weaponId = config.weaponId;
        this.homingTurnRate = config.homingTurnRate;
        this.launchArcDuration = Math.max(0, config.launchArcDuration ?? 0);
        this.trailInterval = Math.max(0, config.trailInterval ?? 0);
        this.launchStart = { x: config.x, y: config.y };
        const dx = config.targetX - config.x;
        const dy = config.targetY - config.y;
        const distance = Math.hypot(dx, dy);
        const directionX = distance > 0.0001 ? dx / distance : 1;
        const directionY = distance > 0.0001 ? dy / distance : 0;
        const forwardDistance = Math.max(0, config.launchForwardDistance ?? 0);
        const arcHeight = Math.max(0, config.launchArcHeight ?? 0);
        this.launchClimbDuration = this.launchArcDuration * 0.45;
        this.launchTargetAngle = Math.atan2(directionY, directionX);
        this.launchRiseLimit = config.y + arcHeight;
        this.launchClimbEnd = {
            x: config.x + directionX * forwardDistance * 0.15,
            y: config.y + arcHeight * 0.55,
        };
        this.launchActive = this.launchArcDuration > 0;
        if (this.launchActive) {
            this.facingRadians = Math.PI / 2;
        }
    }
}
