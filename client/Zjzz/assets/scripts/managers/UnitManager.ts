import {
    BattleFaction,
    BattlePoint,
    BattleRole,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import {
    AssemblyStats,
    BlueprintSelection,
} from '../models/BlueprintModel';
import {
    WeaponDefinition,
    WeaponKind,
    WeaponMountSlot,
} from '../models/WeaponModel';
import { WeaponCatalog } from './WeaponCatalog';
import { UnitCombatConfigStore } from './UnitCombatConfig';
import {
    StageDefinition,
    StageMinionRole,
} from '../models/StageModel';
import {
    MissionEnemyGroupDefinition,
    MissionMinionRole,
} from '../models/MissionStageModel';
import {
    emptySlotMilestoneTiers,
    resolveSlotMilestoneTiers,
    SLOT_MILESTONE_EFFECTS,
} from '../models/SlotMilestoneModel';
import { LoadoutCombatModel } from '../models/LoadoutCombatModel';
import {
    ArmorEquipmentDefinition,
    LoadoutEffectiveStats,
    LoadoutWeaponDefinition,
} from '../models/LoadoutModel';

interface UnitStats {
    maxHp: number;
    armor: number;
    attack: number;
    attackRange: number;
    moveSpeed: number;
    aggroRange: number;
    attackInterval: number;
    radius: number;
}

const COMMANDER_STATS: UnitStats = {
    maxHp: 5000,
    armor: 20,
    attack: 180,
    attackRange: 310,
    moveSpeed: 42,
    aggroRange: 470,
    attackInterval: 1.15,
    radius: 16,
};

const BOSS_STATS: UnitStats = {
    maxHp: 12000,
    armor: 32,
    attack: 82,
    attackRange: 380,
    moveSpeed: 28,
    aggroRange: 620,
    attackInterval: 1.25,
    radius: 24,
};

const ROLE_STATS: Record<Exclude<BattleRole, 'COMMANDER' | 'BOSS'>, UnitStats> = {
    ASSAULT: {
        maxHp: 320,
        armor: 8,
        attack: 22,
        attackRange: 250,
        moveSpeed: 82,
        aggroRange: 300,
        attackInterval: 0.72,
        radius: 7,
    },
    CANNON: {
        maxHp: 440,
        armor: 14,
        attack: 30,
        attackRange: 315,
        moveSpeed: 48,
        aggroRange: 340,
        attackInterval: 1.3,
        radius: 10,
    },
    MISSILE: {
        maxHp: 300,
        armor: 6,
        attack: 25,
        attackRange: 380,
        moveSpeed: 64,
        aggroRange: 390,
        attackInterval: 1.8,
        radius: 8,
    },
    LASER: {
        maxHp: 260,
        armor: 5,
        attack: 24,
        attackRange: 330,
        moveSpeed: 76,
        aggroRange: 350,
        attackInterval: 0.9,
        radius: 7,
    },
};

type MinionRole = Exclude<BattleRole, 'COMMANDER' | 'BOSS'>;

export interface PlayerCommanderLoadout {
    selection?: BlueprintSelection;
    stats?: AssemblyStats;
    slotLevels?: Readonly<Record<string, number>>;
    loadoutCombat?: LoadoutCombatLoadout;
}

export interface LoadoutCombatLoadout {
    readonly armor: ArmorEquipmentDefinition;
    readonly weapon: LoadoutWeaponDefinition;
    readonly effective: LoadoutEffectiveStats;
}

export const MINION_ROLES: ReadonlyArray<MinionRole> = [
    'ASSAULT',
    'CANNON',
    'MISSILE',
    'LASER',
];

const CAMPAIGN_WAVE_ROLES: ReadonlyArray<ReadonlyArray<MinionRole>> = [
    ['ASSAULT', 'CANNON', 'MISSILE', 'LASER'],
    ['ASSAULT', 'ASSAULT', 'CANNON', 'MISSILE', 'LASER'],
    ['ASSAULT', 'ASSAULT', 'CANNON', 'CANNON', 'MISSILE', 'LASER'],
];

const WEAPON_BY_ROLE: Record<MinionRole, WeaponKind> = {
    ASSAULT: 'BULLET',
    CANNON: 'SHELL',
    MISSILE: 'MISSILE',
    LASER: 'LASER',
};

const PRIMARY_WEAPON_BY_PART: Readonly<Record<string, WeaponKind>> = {
    'weapon-mg': 'BULLET',
    'weapon-cannon': 'SHELL',
    'weapon-laser': 'LASER',
    'weapon-energy': 'ENERGY',
    'weapon-missile-main': 'MISSILE',
    'weapon-flame': 'FLAME',
};

const SECONDARY_WEAPON_BY_PART: Readonly<Record<string, WeaponKind>> = {
    'weapon-missile': 'MISSILE',
    'secondary-grenade': 'SHELL',
    'secondary-laser': 'LASER',
    'secondary-flame': 'FLAME',
};

/**
 * 生成压力测试军阵和 P0 战役单位。
 */
export class UnitManager {
    createStressArmies(): BattleUnitModel[] {
        return [
            ...this.createStressArmy('PLAYER', -430),
            ...this.createStressArmy('ENEMY', 430),
        ];
    }

    createCampaignPlayerArmy(
        loadout?: PlayerCommanderLoadout,
        stage?: StageDefinition,
    ): BattleUnitModel[] {
        const spawn = stage?.marker(stage.playerSpawn) ?? { x: -470, y: 0 };
        const commander = this.createCommander('PLAYER', spawn.x, spawn.y, loadout);
        const roles: readonly StageMinionRole[] = stage?.playerRoles ?? [
            'ASSAULT',
            'ASSAULT',
            'CANNON',
            'CANNON',
            'MISSILE',
            'MISSILE',
            'LASER',
            'LASER',
        ];
        const minions = roles.map((role, index) => {
            const column = Math.floor(index / 2);
            const row = index % 2;
            return this.createRoleUnit(
                'PLAYER',
                `P-SQUAD-${twoDigit(index + 1)}`,
                role,
                spawn.x - 48 - column * 34,
                spawn.y + (row === 0 ? -50 : 50),
            );
        });
        return [commander, ...minions];
    }

    createMissionPlayerArmy(
        loadout: PlayerCommanderLoadout | undefined,
        stage: StageDefinition,
        capacity: number,
    ): BattleUnitModel[] {
        const spawn = stage.marker(stage.playerSpawn);
        const commander = this.createCommander('PLAYER', spawn.x, spawn.y, loadout);
        const roles = automaticMissionRoles(capacity);
        const minions = roles.map((role, index) => {
            const column = Math.floor(index / 3);
            const row = index % 3;
            return this.createRoleUnit(
                'PLAYER',
                `P-SQUAD-${twoDigit(index + 1)}`,
                role,
                spawn.x - 52 - column * 30,
                spawn.y + (row - 1) * 42,
            );
        });
        return [commander, ...minions];
    }

    createMissionEnemyGroup(
        group: MissionEnemyGroupDefinition,
        stage: StageDefinition,
    ): BattleUnitModel[] {
        const spawn = stage.marker(group.spawn);
        const units: BattleUnitModel[] = [];
        let index = 0;
        for (const unit of group.units) {
            if (!isRuntimeMinionRole(unit.role)) {
                throw new Error(`任务敌人兵种尚未接入战斗：${unit.role}`);
            }
            for (let repeat = 0; repeat < unit.count; repeat += 1) {
                units.push(this.createRoleUnit(
                    'ENEMY',
                    `E-${group.id}-${twoDigit(index + 1)}`,
                    unit.role,
                    spawn.x + (index % 3) * 32,
                    spawn.y + (index - 1.5) * 36,
                    group.patrolRoute,
                    {
                        aggroRange: group.aggroRadius,
                        homePoint: spawn,
                        leashDistance: group.maxChaseDistance,
                    },
                ));
                index += 1;
            }
        }
        return units;
    }

    createCampaignWave(
        waveNumber: number,
        stage?: StageDefinition,
    ): BattleUnitModel[] {
        const stageWave = stage?.waves[waveNumber - 1];
        const roles: readonly MinionRole[] = stageWave?.roles ?? CAMPAIGN_WAVE_ROLES[waveNumber - 1];
        if (!roles) {
            return [];
        }
        const spawn = stageWave
            ? stage?.marker(stageWave.spawn)
            : { x: 390, y: 0 };
        if (!spawn) {
            return [];
        }
        const units: BattleUnitModel[] = roles.map((role, index) => (
            this.createRoleUnit(
                'ENEMY',
                `E-W${waveNumber}-${twoDigit(index + 1)}`,
                role,
                spawn.x + (index % 2) * 42,
                spawn.y + (index - (roles.length - 1) / 2) * 48,
                stageWave?.route,
            )
        ));
        if (stageWave?.commanderSpawn && stage) {
            const commandSpawn = stage.marker(stageWave.commanderSpawn);
            units.push(this.createCommander('ENEMY', commandSpawn.x, commandSpawn.y));
        } else if (!stage && waveNumber === 3) {
            units.push(this.createCommander('ENEMY', 500, 0));
        }
        return units;
    }

    createCampaignBoss(stage?: StageDefinition): BattleUnitModel {
        const profile = UnitCombatConfigStore.active.profile('BOSS', 'ENEMY');
        const spawn = stage?.marker(stage.bossSpawn) ?? { x: 470, y: 0 };
        return new BattleUnitModel({
            id: 'E-BOSS',
            faction: 'ENEMY',
            role: 'BOSS',
            displayName: '赤焰精英机',
            x: spawn.x,
            y: spawn.y,
            routeId: stage?.bossRoute ?? undefined,
            initialCooldown: 0.8,
            weapons: [
                WeaponCatalog.get('SHELL'),
                WeaponCatalog.get('MISSILE'),
            ],
            muzzleOffsets: profile.muzzles,
            hitOffset: profile.hitPoint,
            ...BOSS_STATS,
        });
    }

    private createStressArmy(
        faction: BattleFaction,
        commanderX: number,
    ): BattleUnitModel[] {
        const prefix = faction === 'PLAYER' ? 'P' : 'E';
        const units: BattleUnitModel[] = [
            this.createCommander(faction, commanderX, 0),
        ];

        for (let index = 0; index < 61; index += 1) {
            const role = MINION_ROLES[index % MINION_ROLES.length];
            units.push(this.createRoleUnit(
                faction,
                `${prefix}-MINION-${twoDigit(index + 1)}`,
                role,
                commanderX,
                (index - 14.5) * 8,
            ));
        }
        return units;
    }

    private createCommander(
        faction: BattleFaction,
        x: number,
        y: number,
        loadout?: PlayerCommanderLoadout,
    ): BattleUnitModel {
        if (faction === 'PLAYER' && loadout?.loadoutCombat) {
            return this.createLoadoutCommander(x, y, loadout.loadoutCombat);
        }
        const legacy = faction === 'PLAYER'
            && loadout?.selection
            && loadout.stats
            ? {
                selection: loadout.selection,
                stats: loadout.stats,
                slotLevels: loadout.slotLevels,
            }
            : null;
        const milestones = legacy
            ? resolveSlotMilestoneTiers(
                legacy.slotLevels,
                legacy.selection,
            )
            : emptySlotMilestoneTiers();
        const stats = legacy
            ? {
                ...COMMANDER_STATS,
                maxHp: Math.round(3000 + legacy.stats.hp * 4.5),
                armor: Math.round(12 + legacy.stats.armor * 0.7),
                attack: Math.round(100 + legacy.stats.firepower),
                moveSpeed: (34 + legacy.stats.speed * 3)
                    * (milestones.lower >= 3
                        ? SLOT_MILESTONE_EFFECTS.lowerSpeedScale
                        : 1),
            }
            : COMMANDER_STATS;
        const weaponLoadout = legacy
            ? commanderWeapons(legacy.selection)
            : {
                definitions: [
                    WeaponCatalog.get(faction === 'PLAYER' ? 'ENERGY' : 'FLAME'),
                ],
                slots: [null] as Array<WeaponMountSlot | null>,
            };
        const profile = UnitCombatConfigStore.active.profile('COMMANDER', faction);
        return new BattleUnitModel({
            id: faction === 'PLAYER' ? 'P-COMMANDER' : 'E-COMMANDER',
            faction,
            role: 'COMMANDER',
            displayName: faction === 'PLAYER' ? '玩家主机甲' : '电脑主机甲',
            x,
            y,
            initialCooldown: 0.25,
            weapons: weaponLoadout.definitions,
            weaponSlots: weaponLoadout.slots,
            appearance: legacy?.selection,
            muzzleOffsets: profile.muzzles,
            hitOffset: profile.hitPoint,
            milestones,
            ...stats,
        });
    }

    private createLoadoutCommander(
        x: number,
        y: number,
        input: LoadoutCombatLoadout,
    ): BattleUnitModel {
        const combat = new LoadoutCombatModel(input);
        const template = WeaponCatalog.get(input.weapon.weaponKind);
        const weapon: WeaponDefinition = {
            ...template,
            id: input.weapon.id,
            label: input.weapon.name,
            attackRange: input.effective.weapon.attackRange,
            attackInterval: input.effective.weapon.attackInterval,
            damageScale: 1,
            projectileSpeed: input.effective.weapon.projectileSpeed,
            projectileRadius: input.effective.weapon.projectileRadius,
        };
        const commander = new BattleUnitModel({
            id: 'P-COMMANDER',
            faction: 'PLAYER',
            role: 'COMMANDER',
            displayName: '玩家主机甲',
            x,
            y,
            initialCooldown: 0.25,
            weapons: [weapon],
            weaponSlots: [null],
            loadoutCombat: combat,
            muzzleOffsets: {},
            hitOffset: { x: 0, y: 0 },
            maxHp: Math.round(input.effective.armor.maxHp),
            armor: Math.round(input.effective.armor.armorRating),
            attack: Math.round(input.effective.weapon.damage),
            attackRange: input.effective.weapon.attackRange,
            moveSpeed: input.effective.armor.moveSpeed * 0.4,
            aggroRange: 470,
            attackInterval: input.effective.weapon.attackInterval,
            radius: Math.max(
                12,
                input.armor.visual.footprintRadius * 0.08,
            ),
        });
        commander.facingRadians = combat.bodyFacingRadians;
        return commander;
    }

    private createRoleUnit(
        faction: BattleFaction,
        id: string,
        role: MinionRole,
        x: number,
        y: number,
        routeId?: string,
        missionBehavior?: {
            aggroRange: number;
            homePoint: BattlePoint;
            leashDistance?: number;
        },
    ): BattleUnitModel {
        const stats = ROLE_STATS[role];
        const profile = UnitCombatConfigStore.active.profile(role, faction);
        return new BattleUnitModel({
            id,
            faction,
            role,
            displayName: `${faction === 'PLAYER' ? '玩家' : '电脑'}${this.roleName(role)}`,
            x,
            y,
            routeId,
            homePoint: missionBehavior?.homePoint,
            leashDistance: missionBehavior?.leashDistance,
            initialCooldown: 0.2 + Math.random() * 0.3,
            weapons: [WeaponCatalog.get(WEAPON_BY_ROLE[role])],
            muzzleOffsets: profile.muzzles,
            hitOffset: profile.hitPoint,
            ...stats,
            aggroRange: missionBehavior?.aggroRange ?? stats.aggroRange,
        });
    }

    private roleName(role: MinionRole): string {
        switch (role) {
            case 'ASSAULT':
                return '突击机';
            case 'CANNON':
                return '重炮机';
            case 'MISSILE':
                return '导弹机';
            case 'LASER':
                return '激光机';
        }
    }
}

function commanderWeapons(selection: BlueprintSelection): {
    definitions: WeaponDefinition[];
    slots: Array<WeaponMountSlot | null>;
} {
    const primaryKind = selection.primaryWeapon
        ? PRIMARY_WEAPON_BY_PART[selection.primaryWeapon] ?? 'ENERGY'
        : 'ENERGY';
    const definitions = [WeaponCatalog.get(primaryKind)];
    const slots: Array<WeaponMountSlot | null> = ['primaryWeapon'];
    const secondaryKind = selection.secondaryWeapon
        ? SECONDARY_WEAPON_BY_PART[selection.secondaryWeapon]
        : undefined;
    if (secondaryKind) {
        definitions.push(WeaponCatalog.get(secondaryKind));
        slots.push('secondaryWeapon');
    }
    return { definitions, slots };
}

function automaticMissionRoles(capacity: number): MinionRole[] {
    const order: MinionRole[] = ['ASSAULT', 'CANNON', 'MISSILE', 'LASER'];
    return Array.from(
        { length: Math.max(0, Math.floor(capacity)) },
        (_, index) => order[index % order.length],
    );
}

function isRuntimeMinionRole(role: MissionMinionRole): role is MinionRole {
    return role === 'ASSAULT'
        || role === 'CANNON'
        || role === 'MISSILE'
        || role === 'LASER';
}

function twoDigit(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}
