import {
    BattlePoint,
    BattleUnitModel,
} from '../models/BattleUnitModel';
import {
    FormationCommand,
    SquadModel,
} from '../models/SquadModel';
import { BattleMath } from '../utils/BattleMath';

const SQUAD_ANCHORS = [
    { x: -70, y: 165 },
    { x: -120, y: 120 },
    { x: -160, y: 70 },
    { x: -185, y: 20 },
    { x: -185, y: -20 },
    { x: -160, y: -70 },
    { x: -120, y: -120 },
    { x: -70, y: -165 },
    { x: -220, y: 80 },
    { x: -220, y: -80 },
];

const MEMBER_OFFSETS = [
    { x: -14, y: -8 },
    { x: 0, y: -8 },
    { x: 14, y: -8 },
    { x: 28, y: 0 },
    { x: -14, y: 8 },
    { x: 0, y: 8 },
    { x: 14, y: 8 },
];

/**
 * 创建十支小队，并把成员安排在主机甲后方。
 */
export class FormationManager {
    private readonly squadByMember = new Map<string, SquadModel>();
    private readonly slotByMember = new Map<string, number>();
    private readonly squadsById = new Map<string, SquadModel>();
    private playerCommand: FormationCommand = 'FOLLOW';
    private bounds = {
        minX: -640,
        minY: -330,
        maxX: 640,
        maxY: 330,
    };

    get currentPlayerCommand(): FormationCommand {
        return this.playerCommand;
    }

    createSquads(units: BattleUnitModel[]): Map<string, SquadModel> {
        this.squadByMember.clear();
        this.slotByMember.clear();
        this.squadsById.clear();
        const squads = new Map<string, SquadModel>();

        for (const faction of ['PLAYER', 'ENEMY'] as const) {
            const commander = units.find(
                (unit) => unit.faction === faction && unit.isCommander,
            );
            if (!commander) {
                continue;
            }
            const minions = units
                .filter(
                    (unit) => unit.faction === faction
                        && !unit.isCommander
                        && !unit.isStructure,
                )
                .sort((a, b) => a.id.localeCompare(b.id));
            const squadCount = Math.min(10, minions.length);
            const baseSquadSize = Math.floor(minions.length / Math.max(1, squadCount));
            const extraMembers = squadCount > 0
                ? minions.length % squadCount
                : 0;

            for (let squadIndex = 0; squadIndex < squadCount; squadIndex += 1) {
                const start = squadIndex * baseSquadSize + Math.min(squadIndex, extraMembers);
                const count = baseSquadSize + (squadIndex < extraMembers ? 1 : 0);
                const members = minions.slice(start, start + count);
                const squad = new SquadModel(
                    `${faction}-SQUAD-${squadIndex + 1}`,
                    faction,
                    commander.id,
                    squadIndex,
                    members.map((member) => member.id),
                    faction === 'PLAYER' ? this.playerCommand : 'FOLLOW',
                );
                squads.set(squad.id, squad);
                this.squadsById.set(squad.id, squad);
                members.forEach((member, slotIndex) => {
                    this.squadByMember.set(member.id, squad);
                    this.slotByMember.set(member.id, slotIndex);
                });
            }
        }
        return squads;
    }

    setPlayerCommand(command: FormationCommand): void {
        this.playerCommand = command;
        for (const squad of this.squadsById.values()) {
            if (squad.faction === 'PLAYER') {
                squad.command = command;
            }
        }
    }

    setWorldBounds(bounds: {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    }): void {
        this.bounds = { ...bounds };
    }

    assignInitialPositions(units: BattleUnitModel[]): void {
        const commanders = new Map(
            units
                .filter((unit) => unit.isCommander)
                .map((unit) => [unit.faction, unit]),
        );
        for (const unit of units) {
            if (unit.isCommander || unit.isStructure) {
                continue;
            }
            const commander = commanders.get(unit.faction);
            if (!commander) {
                continue;
            }
            const target = this.followTargetFor(unit, commander);
            if (target) {
                this.clampToField(target);
                unit.position.x = target.x;
                unit.position.y = target.y;
            }
        }
    }

    followTargetFor(
        unit: BattleUnitModel,
        commander: BattleUnitModel,
    ): BattlePoint | null {
        const squad = this.squadByMember.get(unit.id);
        const slot = this.slotByMember.get(unit.id);
        if (!squad || slot === undefined) {
            return null;
        }
        const anchor = SQUAD_ANCHORS[squad.formationIndex];
        const offset = MEMBER_OFFSETS[slot];
        const forwardX = Math.cos(commander.facingRadians);
        const forwardY = Math.sin(commander.facingRadians);
        const rightX = -forwardY;
        const rightY = forwardX;
        const localX = anchor.x + offset.x;
        const localY = anchor.y + offset.y;
        return {
            x: commander.position.x + forwardX * localX + rightX * localY,
            y: commander.position.y + forwardY * localX + rightY * localY,
        };
    }

    clampToField(point: BattlePoint): void {
        point.x = BattleMath.clamp(point.x, this.bounds.minX, this.bounds.maxX);
        point.y = BattleMath.clamp(point.y, this.bounds.minY, this.bounds.maxY);
    }
}
