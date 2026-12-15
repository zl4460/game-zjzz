import { BattleEventModel } from '../models/BattleEventModel';
import { BattlePlayerInput } from '../models/BattleInputModel';
import { BattleResultModel } from '../models/BattleResultModel';
import { BattlefieldModel } from '../models/BattlefieldModel';
import { StageDefinition } from '../models/StageModel';
import { FormationCommand } from '../models/SquadModel';
import { NavigationManager } from './NavigationManager';

export interface BattleRuntime {
    readonly stage: StageDefinition | null;
    readonly battlefield: BattlefieldModel;
    readonly result: BattleResultModel | null;
    readonly formationCommand: FormationCommand;
    readonly navigationManager: NavigationManager | null;

    setFormationCommand(command: FormationCommand): void;
    reset(): void;
    update(
        deltaSeconds: number,
        playerInput?: BattlePlayerInput | null,
        manualPlayerControl?: boolean,
    ): BattleEventModel[];
}
