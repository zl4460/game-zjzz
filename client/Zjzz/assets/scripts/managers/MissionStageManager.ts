import {
    MissionCompletionDefinition,
    MissionDeploymentDefinition,
    MissionEnemyGroupBehavior,
    MissionEnemyGroupDefinition,
    MissionFailureDefinition,
    MissionInteractableDefinition,
    MissionInteractableType,
    MissionMinionRole,
    MissionObjectiveDefinition,
    MissionObjectiveType,
    MissionStageDefinition,
    MissionTriggerDefinition,
    MissionTriggerType,
} from '../models/MissionStageModel';
import {
    RuntimeMapData,
    RuntimeMapMarker,
    StageNavigationDefinition,
} from '../models/StageModel';

const OBJECTIVE_TYPES = new Set<MissionObjectiveType>([
    'ELIMINATE_GROUP',
    'REACH_ZONE',
    'COLLECT_ITEM',
    'INTERACT',
    'DEFEND_TARGET',
    'SURVIVE_TIME',
    'OPTIONAL_KILL',
]);

const ENEMY_BEHAVIORS = new Set<MissionEnemyGroupBehavior>([
    'GARRISON',
    'PATROL',
    'AMBUSH',
    'GUARD',
    'BOSS',
]);

const MINION_ROLES = new Set<MissionMinionRole>([
    'ASSAULT',
    'CANNON',
    'MISSILE',
    'LASER',
    'GUARD',
    'ENGINEER',
]);

const INTERACTABLE_TYPES = new Set<MissionInteractableType>([
    'SUPPLY',
    'TERMINAL',
    'RELAY',
    'GATE',
]);

const TRIGGER_TYPES = new Set<MissionTriggerType>([
    'ON_STAGE_START',
    'ON_ENTER_ZONE',
    'ON_OBJECTIVE_COMPLETE',
    'ON_GROUP_DEFEATED',
    'ON_INTERACT',
]);

export class MissionStageValidationError extends Error {
    constructor(readonly issues: readonly string[]) {
        super(`任务关卡校验失败：\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
        this.name = 'MissionStageValidationError';
    }
}

/**
 * Validates and normalizes the mission-oriented stage contract consumed by
 * MissionBattleManager.
 */
export class MissionStageManager {
    static create(stageValue: unknown, mapValue: unknown): MissionStageDefinition {
        const issues: string[] = [];
        if (!isRecord(stageValue)) {
            throw new MissionStageValidationError(['Stage 根节点必须是对象']);
        }
        if (!isRecord(mapValue)) {
            throw new MissionStageValidationError(['地图根节点必须是对象']);
        }

        const stageId = readString(stageValue, 'stageId', 'stage', issues);
        const chapterId = readString(stageValue, 'chapterId', 'stage', issues);
        const displayName = readString(stageValue, 'displayName', 'stage', issues);
        const mapId = readString(stageValue, 'mapId', 'stage', issues);
        const mapFile = readString(stageValue, 'mapFile', 'stage', issues);
        const runtimeMapFile = readString(
            stageValue,
            'runtimeMapFile',
            'stage',
            issues,
        );
        const playerSpawn = readString(stageValue, 'playerSpawn', 'stage', issues);
        const rewardTableId = readString(
            stageValue,
            'rewardTableId',
            'stage',
            issues,
        );

        const map = readRuntimeMap(mapValue, issues);
        const markerNames = new Set(Object.keys(map.markers));
        const routeNames = new Set(Object.keys(map.routes));
        if (mapId && map.mapId && mapId !== map.mapId) {
            issues.push(`Stage 与地图 mapId 不一致：${mapId} / ${map.mapId}`);
        }
        if (playerSpawn && !markerNames.has(playerSpawn)) {
            issues.push(`玩家出生点标记不存在：${playerSpawn}`);
        }

        const navigation = readNavigation(stageValue.navigation, issues);
        const deployment = readDeployment(stageValue.deployment, issues);
        const objectives = readObjectives(stageValue.objectives, issues);
        const enemyGroups = readEnemyGroups(stageValue.enemyGroups, issues);
        const interactables = readInteractables(stageValue.interactables, issues);
        const triggers = readTriggers(stageValue.triggers, issues);
        const completion = readCompletion(stageValue.completion, issues);
        const failure = readFailure(stageValue.failure, issues);

        validateUniqueIds('objective', objectives, issues);
        validateUniqueIds('enemyGroup', enemyGroups, issues);
        validateUniqueIds('interactable', interactables, issues);
        validateUniqueIds('trigger', triggers, issues);

        const objectiveIds = new Set(objectives.map((objective) => objective.id));
        const groupIds = new Set(enemyGroups.map((group) => group.id));
        const interactableIds = new Set(
            interactables.map((interactable) => interactable.id),
        );
        const triggerIds = new Set(triggers.map((trigger) => trigger.id));

        validateObjectives(
            objectives,
            objectiveIds,
            groupIds,
            interactables,
            markerNames,
            issues,
        );
        validateEnemyGroups(
            enemyGroups,
            markerNames,
            routeNames,
            triggerIds,
            issues,
        );
        validateInteractables(interactables, markerNames, issues);
        validateTriggers(
            triggers,
            objectiveIds,
            groupIds,
            markerNames,
            issues,
        );
        validateCompletion(
            completion,
            objectives,
            objectiveIds,
            issues,
        );
        validateFailure(failure, markerNames, interactableIds, issues);

        if (issues.length > 0) {
            throw new MissionStageValidationError(issues);
        }
        if (
            !stageId
            || !chapterId
            || !displayName
            || !mapId
            || !mapFile
            || !runtimeMapFile
            || !playerSpawn
            || !rewardTableId
        ) {
            throw new MissionStageValidationError(['Stage 字段读取后仍不完整']);
        }
        return new MissionStageDefinition({
            stageId,
            chapterId,
            displayName,
            mapId,
            mapFile,
            runtimeMapFile,
            playerSpawn,
            objectives,
            enemyGroups,
            interactables,
            triggers,
            deployment,
            completion,
            failure,
            rewardTableId,
            navigation,
            map,
        });
    }
}

function readObjectives(
    value: unknown,
    issues: string[],
): MissionObjectiveDefinition[] {
    if (!Array.isArray(value) || value.length === 0) {
        issues.push('stage.objectives 必须是非空数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `stage.objectives[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return invalidObjective(index);
        }
        const type = entry.type as MissionObjectiveType;
        if (!OBJECTIVE_TYPES.has(type)) {
            issues.push(`${path}.type 无效：${String(entry.type)}`);
        }
        const dependsOn = Array.isArray(entry.dependsOn)
            ? entry.dependsOn.filter(isString)
            : [];
        return {
            id: readString(entry, 'id', path, issues) ?? `invalid-${index}`,
            type,
            required: entry.required !== false,
            targetId: isString(entry.targetId) ? entry.targetId : undefined,
            count: readOptionalPositiveInteger(entry.count, `${path}.count`, issues),
            durationSeconds: readOptionalPositiveNumber(
                entry.durationSeconds,
                `${path}.durationSeconds`,
                issues,
            ),
            dependsOn,
            description: isString(entry.description)
                ? entry.description
                : '',
        };
    });
}

function validateObjectives(
    objectives: MissionObjectiveDefinition[],
    objectiveIds: Set<string>,
    groupIds: Set<string>,
    interactables: MissionInteractableDefinition[],
    markerNames: Set<string>,
    issues: string[],
): void {
    const interactableById = new Map(
        interactables.map((interactable) => [interactable.id, interactable]),
    );
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string): void => {
        if (visiting.has(id)) {
            issues.push(`任务依赖存在循环：${id}`);
            return;
        }
        if (visited.has(id)) {
            return;
        }
        visiting.add(id);
        const objective = objectives.find((item) => item.id === id);
        for (const dependency of objective?.dependsOn ?? []) {
            if (!objectiveIds.has(dependency)) {
                issues.push(`任务 ${id} 依赖不存在的任务 ${dependency}`);
            } else {
                visit(dependency);
            }
        }
        visiting.delete(id);
        visited.add(id);
    };

    for (const objective of objectives) {
        visit(objective.id);
        const path = `objective.${objective.id}`;
        switch (objective.type) {
            case 'ELIMINATE_GROUP':
            case 'OPTIONAL_KILL':
                if (!objective.targetId || !groupIds.has(objective.targetId)) {
                    issues.push(`${path} 引用了不存在的敌人组 ${objective.targetId ?? ''}`);
                }
                break;
            case 'REACH_ZONE':
                if (!objective.targetId || !markerNames.has(objective.targetId)) {
                    issues.push(`${path} 引用了不存在的地图标记 ${objective.targetId ?? ''}`);
                }
                break;
            case 'INTERACT':
                if (!objective.targetId || !interactableById.has(objective.targetId)) {
                    issues.push(`${path} 引用了不存在的互动物 ${objective.targetId ?? ''}`);
                } else if (
                    (interactableById.get(objective.targetId)?.durationSeconds ?? 0) <= 0
                ) {
                    issues.push(`${path} 的互动物 durationSeconds 必须是正数`);
                }
                break;
            case 'DEFEND_TARGET': {
                const target = objective.targetId
                    ? interactableById.get(objective.targetId)
                    : undefined;
                if (!target) {
                    issues.push(
                        `${path} 引用了不存在的防守目标互动物 ${objective.targetId ?? ''}`,
                    );
                } else if (!target.maxHp || target.maxHp <= 0) {
                    issues.push(`${path} 的互动物 maxHp 必须是正数`);
                }
                if (!objective.durationSeconds || objective.durationSeconds <= 0) {
                    issues.push(`${path} 的 durationSeconds 必须是正数`);
                }
                break;
            }
            case 'COLLECT_ITEM':
                if (!objective.targetId) {
                    issues.push(`${path} 缺少任务物品 targetId`);
                }
                if (!objective.count || objective.count <= 0) {
                    issues.push(`${path} 的 count 必须是正整数`);
                }
                break;
            case 'SURVIVE_TIME':
                if (!objective.durationSeconds || objective.durationSeconds <= 0) {
                    issues.push(`${path} 的 durationSeconds 必须是正数`);
                }
                break;
        }
    }
}

function readEnemyGroups(
    value: unknown,
    issues: string[],
): MissionEnemyGroupDefinition[] {
    if (!Array.isArray(value)) {
        issues.push('stage.enemyGroups 必须是数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `stage.enemyGroups[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: `invalid-${index}`,
                behavior: 'GARRISON',
                spawn: '',
                units: [],
                aggroRadius: 0,
            };
        }
        const behavior = entry.behavior as MissionEnemyGroupBehavior;
        if (!ENEMY_BEHAVIORS.has(behavior)) {
            issues.push(`${path}.behavior 无效：${String(entry.behavior)}`);
        }
        const units = readEnemyUnits(entry.units, `${path}.units`, issues);
        return {
            id: readString(entry, 'id', path, issues) ?? `invalid-${index}`,
            behavior,
            spawn: readString(entry, 'spawn', path, issues) ?? '',
            units,
            patrolRoute: isNonEmptyString(entry.patrolRoute)
                ? entry.patrolRoute
                : undefined,
            aggroRadius: readPositiveNumber(
                entry,
                'aggroRadius',
                path,
                issues,
            ) ?? 0,
            maxChaseDistance: readOptionalPositiveNumber(
                entry.maxChaseDistance,
                `${path}.maxChaseDistance`,
                issues,
            ),
            triggerId: isString(entry.triggerId) ? entry.triggerId : undefined,
        };
    });
}

function readEnemyUnits(
    value: unknown,
    path: string,
    issues: string[],
): MissionEnemyGroupDefinition['units'] {
    if (!Array.isArray(value) || value.length === 0) {
        issues.push(`${path} 必须是非空数组`);
        return [];
    }
    return value.map((entry, index) => {
        const entryPath = `${path}[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${entryPath} 必须是对象`);
            return { role: 'ASSAULT', count: 0 };
        }
        const role = entry.role as MissionMinionRole;
        if (!MINION_ROLES.has(role)) {
            issues.push(`${entryPath}.role 无效：${String(entry.role)}`);
        }
        return {
            role,
            count: readPositiveNumber(entry, 'count', entryPath, issues) ?? 0,
            level: readOptionalPositiveNumber(entry.level, `${entryPath}.level`, issues),
        };
    });
}

function validateEnemyGroups(
    groups: MissionEnemyGroupDefinition[],
    markerNames: Set<string>,
    routeNames: Set<string>,
    triggerIds: Set<string>,
    issues: string[],
): void {
    for (const group of groups) {
        if (!markerNames.has(group.spawn)) {
            issues.push(`敌人组 ${group.id} 出生标记不存在：${group.spawn}`);
        }
        if (group.patrolRoute && !routeNames.has(group.patrolRoute)) {
            issues.push(`敌人组 ${group.id} 巡逻路线不存在：${group.patrolRoute}`);
        }
        if (group.triggerId && !triggerIds.has(group.triggerId)) {
            issues.push(`敌人组 ${group.id} 触发器不存在：${group.triggerId}`);
        }
    }
}

function readInteractables(
    value: unknown,
    issues: string[],
): MissionInteractableDefinition[] {
    if (!Array.isArray(value)) {
        issues.push('stage.interactables 必须是数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `stage.interactables[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: `invalid-${index}`,
                markerId: '',
                type: 'TERMINAL',
                durationSeconds: 0,
            };
        }
        const type = entry.type as MissionInteractableType;
        if (!INTERACTABLE_TYPES.has(type)) {
            issues.push(`${path}.type 无效：${String(entry.type)}`);
        }
        return {
            id: readString(entry, 'id', path, issues) ?? `invalid-${index}`,
            markerId: readString(entry, 'markerId', path, issues) ?? '',
            type,
            durationSeconds: readOptionalPositiveNumber(
                entry.durationSeconds,
                `${path}.durationSeconds`,
                issues,
            ) ?? 0,
            displayName: isNonEmptyString(entry.displayName)
                ? entry.displayName
                : undefined,
            maxHp: readOptionalPositiveNumber(
                entry.maxHp,
                `${path}.maxHp`,
                issues,
            ),
            armor: readOptionalNonNegativeNumber(
                entry.armor,
                `${path}.armor`,
                issues,
            ),
            radius: readOptionalPositiveNumber(
                entry.radius,
                `${path}.radius`,
                issues,
            ),
            itemId: isString(entry.itemId) ? entry.itemId : undefined,
            itemCount: readOptionalPositiveInteger(
                entry.itemCount,
                `${path}.itemCount`,
                issues,
            ),
        };
    });
}

function validateInteractables(
    interactables: MissionInteractableDefinition[],
    markerNames: Set<string>,
    issues: string[],
): void {
    for (const interactable of interactables) {
        if (!markerNames.has(interactable.markerId)) {
            issues.push(
                `互动物 ${interactable.id} 标记不存在：${interactable.markerId}`,
            );
        }
    }
}

function readTriggers(
    value: unknown,
    issues: string[],
): MissionTriggerDefinition[] {
    if (value === undefined) {
        return [];
    }
    if (!Array.isArray(value)) {
        issues.push('stage.triggers 必须是数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `stage.triggers[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return { id: `invalid-${index}`, type: 'ON_STAGE_START' };
        }
        const type = entry.type as MissionTriggerType;
        if (!TRIGGER_TYPES.has(type)) {
            issues.push(`${path}.type 无效：${String(entry.type)}`);
        }
        return {
            id: readString(entry, 'id', path, issues) ?? `invalid-${index}`,
            type,
            sourceId: isString(entry.sourceId) ? entry.sourceId : undefined,
            targetId: isString(entry.targetId) ? entry.targetId : undefined,
            once: entry.once !== false,
        };
    });
}

function validateTriggers(
    triggers: MissionTriggerDefinition[],
    objectiveIds: Set<string>,
    groupIds: Set<string>,
    markerNames: Set<string>,
    issues: string[],
): void {
    for (const trigger of triggers) {
        if (trigger.type === 'ON_ENTER_ZONE') {
            if (!trigger.sourceId || !markerNames.has(trigger.sourceId)) {
                issues.push(`触发器 ${trigger.id} 的区域不存在：${trigger.sourceId ?? ''}`);
            }
        }
        if (trigger.type === 'ON_OBJECTIVE_COMPLETE'
            && trigger.sourceId
            && !objectiveIds.has(trigger.sourceId)) {
            issues.push(`触发器 ${trigger.id} 的任务不存在：${trigger.sourceId}`);
        }
        if (trigger.type === 'ON_GROUP_DEFEATED'
            && trigger.sourceId
            && !groupIds.has(trigger.sourceId)) {
            issues.push(`触发器 ${trigger.id} 的敌人组不存在：${trigger.sourceId}`);
        }
    }
}

function readCompletion(
    value: unknown,
    issues: string[],
): MissionCompletionDefinition {
    if (!isRecord(value)) {
        issues.push('stage.completion 必须是对象');
        return { requiredObjectives: [], delayMs: 1000, freezeCombat: true };
    }
    const requiredObjectives = Array.isArray(value.requiredObjectives)
        ? value.requiredObjectives.filter(isString)
        : [];
    if (requiredObjectives.length === 0) {
        issues.push('stage.completion.requiredObjectives 必须是非空数组');
    }
    const delayMs = readPositiveNumber(value, 'delayMs', 'stage.completion', issues) ?? 0;
    if (delayMs !== 1000) {
        issues.push('stage.completion.delayMs 当前必须为1000');
    }
    return {
        requiredObjectives,
        delayMs,
        freezeCombat: value.freezeCombat !== false,
    };
}

function validateCompletion(
    completion: MissionCompletionDefinition,
    objectives: MissionObjectiveDefinition[],
    objectiveIds: Set<string>,
    issues: string[],
): void {
    const requiredFromObjectives = objectives
        .filter((objective) => objective.required)
        .map((objective) => objective.id);
    for (const id of completion.requiredObjectives) {
        if (!objectiveIds.has(id)) {
            issues.push(`completion 引用不存在的任务 ${id}`);
        }
    }
    for (const id of requiredFromObjectives) {
        if (completion.requiredObjectives.indexOf(id) < 0) {
            issues.push(`必做任务 ${id} 未加入 completion.requiredObjectives`);
        }
    }
    if (!completion.freezeCombat) {
        issues.push('任务完成后必须冻结伤害和新索敌');
    }
}

function readFailure(
    value: unknown,
    issues: string[],
): MissionFailureDefinition {
    if (!isRecord(value)) {
        issues.push('stage.failure 必须是对象');
        return { failOnCommanderDestroyed: true };
    }
    return {
        failOnCommanderDestroyed: value.failOnCommanderDestroyed !== false,
        timeLimitSeconds: readOptionalPositiveNumber(
            value.timeLimitSeconds,
            'stage.failure.timeLimitSeconds',
            issues,
        ),
        protectedTargetIds: Array.isArray(value.protectedTargetIds)
            ? value.protectedTargetIds.filter(isString)
            : [],
    };
}

function validateFailure(
    failure: MissionFailureDefinition,
    markerNames: Set<string>,
    interactableIds: Set<string>,
    issues: string[],
): void {
    if (!failure.failOnCommanderDestroyed) {
        issues.push('当前任务关卡必须启用主机甲摧毁失败');
    }
    for (const targetId of failure.protectedTargetIds ?? []) {
        if (!markerNames.has(targetId) && !interactableIds.has(targetId)) {
            issues.push(`防守目标不存在：${targetId}`);
        }
    }
}

function readDeployment(
    value: unknown,
    issues: string[],
): MissionDeploymentDefinition {
    if (!isRecord(value)) {
        issues.push('stage.deployment 必须是对象');
        return { baseCapacity: 0, autoRoster: true };
    }
    return {
        baseCapacity: readPositiveNumber(value, 'baseCapacity', 'stage.deployment', issues) ?? 0,
        autoRoster: value.autoRoster !== false,
        maxCapacity: readOptionalPositiveNumber(
            value.maxCapacity,
            'stage.deployment.maxCapacity',
            issues,
        ),
    };
}

function readNavigation(
    value: unknown,
    issues: string[],
): StageNavigationDefinition {
    if (!isRecord(value)) {
        issues.push('stage.navigation 必须是对象');
        return { cellSize: 24, agentRadius: 14, defaultCost: 1.18, maxFlowCache: 64 };
    }
    return {
        cellSize: readPositiveNumber(value, 'cellSize', 'stage.navigation', issues) ?? 24,
        agentRadius: readPositiveNumber(value, 'agentRadius', 'stage.navigation', issues) ?? 14,
        defaultCost: readPositiveNumber(value, 'defaultCost', 'stage.navigation', issues) ?? 1.18,
        maxFlowCache: readPositiveNumber(value, 'maxFlowCache', 'stage.navigation', issues) ?? 64,
    };
}

function readRuntimeMap(value: Record<string, unknown>, issues: string[]): RuntimeMapData {
    const markers = isRecord(value.markers) ? value.markers : {};
    if (!Object.keys(markers).length) {
        issues.push('地图缺少 markers');
    }
    const routes = isRecord(value.routes) ? value.routes : {};
    const world = isRecord(value.world) ? value.world : {};
    const source = isRecord(value.source) ? value.source : {};
    return {
        version: String(value.version ?? ''),
        stageId: String(value.stageId ?? ''),
        mapId: String(value.mapId ?? ''),
        style: isNonEmptyString(value.style)
            ? value.style
            : '2.5d',
        ground: isNonEmptyString(value.ground)
            ? value.ground
            : '',
        artMode: value.artMode === 'baked' ? 'baked' : 'layered',
        source: {
            width: Number(source.width ?? 0),
            height: Number(source.height ?? 0),
        },
        world: {
            width: Number(world.width ?? 0),
            height: Number(world.height ?? 0),
            minX: Number(world.minX ?? 0),
            minY: Number(world.minY ?? 0),
            maxX: Number(world.maxX ?? 0),
            maxY: Number(world.maxY ?? 0),
        },
        markers: markers as Record<string, RuntimeMapMarker>,
        elements: Array.isArray(value.elements)
            ? value.elements.map((entry) => normalizeElement(entry))
            : [],
        obstacles: Array.isArray(value.obstacles) ? value.obstacles as RuntimeMapData['obstacles'] : [],
        terrainAreas: Array.isArray(value.terrainAreas) ? value.terrainAreas as RuntimeMapData['terrainAreas'] : [],
        routes: routes as RuntimeMapData['routes'],
    };
}

function normalizeElement(value: unknown): RuntimeMapData['elements'][number] {
    const entry = isRecord(value) ? value : {};
    const prefab = String(entry.prefab ?? '');
    const sprite = String(entry.sprite ?? '');
    const rawMode = entry.renderMode;
    const renderMode = rawMode === 'baked' || rawMode === 'sprite'
        || rawMode === 'prefab' || rawMode === 'debug'
        ? rawMode
        : prefab
            ? 'prefab'
            : sprite
                ? 'sprite'
                : 'debug';
    return {
        ...(entry as unknown as RuntimeMapData['elements'][number]),
        id: String(entry.id ?? ''),
        name: String(entry.name ?? entry.id ?? ''),
        type: String(entry.type ?? ''),
        layer: String(entry.layer ?? ''),
        x: Number(entry.x ?? 0),
        y: Number(entry.y ?? 0),
        width: Number(entry.width ?? 0),
        height: Number(entry.height ?? 0),
        rotation: Number(entry.rotation ?? 0),
        prefab,
        sprite,
        renderMode,
        depth: Number(entry.depth ?? 0),
        collision: entry.collision === true,
        visible: entry.visible === true,
    };
}

function validateUniqueIds(
    label: string,
    values: Array<{ id: string }>,
    issues: string[],
): void {
    const seen = new Set<string>();
    for (const value of values) {
        if (seen.has(value.id)) {
            issues.push(`${label} ID 重复：${value.id}`);
        }
        seen.add(value.id);
    }
}

function invalidObjective(index: number): MissionObjectiveDefinition {
    return {
        id: `invalid-${index}`,
        type: 'SURVIVE_TIME',
        required: true,
        durationSeconds: 0,
        dependsOn: [],
        description: '',
    };
}

function readString(
    value: Record<string, unknown>,
    key: string,
    path: string,
    issues: string[],
): string | null {
    if (!isNonEmptyString(value[key])) {
        issues.push(`${path}.${key} 必须是非空字符串`);
        return null;
    }
    return value[key];
}

function readPositiveNumber(
    value: Record<string, unknown>,
    key: string,
    path: string,
    issues: string[],
): number | null {
    const numberValue = value[key];
    if (typeof numberValue !== 'number' || !Number.isFinite(numberValue) || numberValue <= 0) {
        issues.push(`${path}.${key} 必须是正数`);
        return null;
    }
    return numberValue;
}

function readOptionalPositiveNumber(
    value: unknown,
    path: string,
    issues: string[],
): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        issues.push(`${path} 必须是正数`);
        return undefined;
    }
    return value;
}

function readOptionalPositiveInteger(
    value: unknown,
    path: string,
    issues: string[],
): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (!Number.isInteger(value) || (value as number) <= 0) {
        issues.push(`${path} 必须是正整数`);
        return undefined;
    }
    return value as number;
}

function readOptionalNonNegativeNumber(
    value: unknown,
    path: string,
    issues: string[],
): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        issues.push(`${path} 必须是非负数`);
        return undefined;
    }
    return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
    return typeof value === 'string' && value.length > 0;
}

function isNonEmptyString(value: unknown): value is string {
    return isString(value) && value.trim().length > 0;
}
