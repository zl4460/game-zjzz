import {
    RuntimeMapData,
    StageNavigationDefinition,
} from './StageModel';

export type MissionObjectiveType =
    | 'ELIMINATE_GROUP'
    | 'REACH_ZONE'
    | 'COLLECT_ITEM'
    | 'INTERACT'
    | 'DEFEND_TARGET'
    | 'SURVIVE_TIME'
    | 'OPTIONAL_KILL';

export type MissionEnemyGroupBehavior =
    | 'GARRISON'
    | 'PATROL'
    | 'AMBUSH'
    | 'GUARD'
    | 'BOSS';

export type MissionMinionRole =
    | 'ASSAULT'
    | 'CANNON'
    | 'MISSILE'
    | 'LASER'
    | 'GUARD'
    | 'ENGINEER';

export type MissionInteractableType =
    | 'SUPPLY'
    | 'TERMINAL'
    | 'RELAY'
    | 'GATE';

export type MissionTriggerType =
    | 'ON_STAGE_START'
    | 'ON_ENTER_ZONE'
    | 'ON_OBJECTIVE_COMPLETE'
    | 'ON_GROUP_DEFEATED'
    | 'ON_INTERACT';

export interface MissionObjectiveDefinition {
    id: string;
    type: MissionObjectiveType;
    required: boolean;
    targetId?: string;
    count?: number;
    durationSeconds?: number;
    dependsOn?: string[];
    description: string;
}

export interface MissionEnemyUnitDefinition {
    role: MissionMinionRole;
    count: number;
    level?: number;
}

export interface MissionEnemyGroupDefinition {
    id: string;
    behavior: MissionEnemyGroupBehavior;
    spawn: string;
    units: MissionEnemyUnitDefinition[];
    patrolRoute?: string;
    aggroRadius: number;
    maxChaseDistance?: number;
    triggerId?: string;
}

export interface MissionInteractableDefinition {
    id: string;
    markerId: string;
    type: MissionInteractableType;
    durationSeconds: number;
    displayName?: string;
    maxHp?: number;
    armor?: number;
    radius?: number;
    itemId?: string;
    itemCount?: number;
}

export interface MissionTriggerDefinition {
    id: string;
    type: MissionTriggerType;
    sourceId?: string;
    targetId?: string;
    once?: boolean;
}

export interface MissionDeploymentDefinition {
    baseCapacity: number;
    autoRoster: boolean;
    maxCapacity?: number;
}

export interface MissionCompletionDefinition {
    requiredObjectives: string[];
    delayMs: number;
    freezeCombat: boolean;
}

export interface MissionFailureDefinition {
    failOnCommanderDestroyed: boolean;
    timeLimitSeconds?: number;
    protectedTargetIds?: string[];
}

export interface MissionObjectiveState {
    id: string;
    description: string;
    required: boolean;
    complete: boolean;
    progress: number;
    target: number;
}

export interface MissionDefendTargetState {
    interactableId: string;
    unitId: string;
    displayName: string;
    hp: number;
    maxHp: number;
    alive: boolean;
}

export class MissionStageDefinition {
    readonly stageId: string;
    readonly chapterId: string;
    readonly displayName: string;
    readonly mapId: string;
    readonly mapFile: string;
    readonly runtimeMapFile: string;
    readonly playerSpawn: string;
    readonly objectives: MissionObjectiveDefinition[];
    readonly enemyGroups: MissionEnemyGroupDefinition[];
    readonly interactables: MissionInteractableDefinition[];
    readonly triggers: MissionTriggerDefinition[];
    readonly deployment: MissionDeploymentDefinition;
    readonly completion: MissionCompletionDefinition;
    readonly failure: MissionFailureDefinition;
    readonly rewardTableId: string;
    readonly navigation: StageNavigationDefinition;
    readonly map: RuntimeMapData;

    constructor(input: {
        stageId: string;
        chapterId: string;
        displayName: string;
        mapId: string;
        mapFile: string;
        runtimeMapFile: string;
        playerSpawn: string;
        objectives: MissionObjectiveDefinition[];
        enemyGroups: MissionEnemyGroupDefinition[];
        interactables: MissionInteractableDefinition[];
        triggers: MissionTriggerDefinition[];
        deployment: MissionDeploymentDefinition;
        completion: MissionCompletionDefinition;
        failure: MissionFailureDefinition;
        rewardTableId: string;
        navigation: StageNavigationDefinition;
        map: RuntimeMapData;
    }) {
        this.stageId = input.stageId;
        this.chapterId = input.chapterId;
        this.displayName = input.displayName;
        this.mapId = input.mapId;
        this.mapFile = input.mapFile;
        this.runtimeMapFile = input.runtimeMapFile;
        this.playerSpawn = input.playerSpawn;
        this.objectives = input.objectives.map((objective) => ({
            ...objective,
            dependsOn: [...(objective.dependsOn ?? [])],
        }));
        this.enemyGroups = input.enemyGroups.map((group) => ({
            ...group,
            units: group.units.map((unit) => ({ ...unit })),
        }));
        this.interactables = input.interactables.map((interactable) => ({
            ...interactable,
        }));
        this.triggers = input.triggers.map((trigger) => ({ ...trigger }));
        this.deployment = { ...input.deployment };
        this.completion = {
            ...input.completion,
            requiredObjectives: [...input.completion.requiredObjectives],
        };
        this.failure = {
            ...input.failure,
            protectedTargetIds: [...(input.failure.protectedTargetIds ?? [])],
        };
        this.rewardTableId = input.rewardTableId;
        this.navigation = { ...input.navigation };
        this.map = input.map;
    }
}
