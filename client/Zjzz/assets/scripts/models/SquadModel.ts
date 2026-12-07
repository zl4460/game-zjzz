import { BattleFaction } from './BattleUnitModel';

export type FormationCommand = 'FOLLOW' | 'RALLY' | 'FOCUS' | 'HOLD';

/**
 * 61 个小兵分成 10 个小队，其中一队 7 人，其余每队 6 人。
 */
export class SquadModel {
    readonly id: string;
    readonly faction: BattleFaction;
    readonly commanderId: string;
    readonly formationIndex: number;
    readonly memberIds: string[];
    command: FormationCommand;

    constructor(
        id: string,
        faction: BattleFaction,
        commanderId: string,
        formationIndex: number,
        memberIds: string[],
        command: FormationCommand = 'FOLLOW',
    ) {
        this.id = id;
        this.faction = faction;
        this.commanderId = commanderId;
        this.formationIndex = formationIndex;
        this.memberIds = [...memberIds];
        this.command = command;
    }
}
