import {
    RuntimeMapData,
    RuntimeMapElement,
    RuntimeMapObstacle,
    RuntimeRoute,
    RuntimeTerrainArea,
    StageDefinition,
    StageMinionRole,
    StageWaveDefinition,
} from '../models/StageModel';

const MINION_ROLES = new Set<StageMinionRole>([
    'ASSAULT',
    'CANNON',
    'MISSILE',
    'LASER',
]);

export class StageValidationError extends Error {
    constructor(readonly issues: readonly string[]) {
        super(`关卡配置校验失败：\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
        this.name = 'StageValidationError';
    }
}

/**
 * Combines a hand-authored stage JSON with the compiled TMX runtime map.
 * @deprecated 正式关卡统一使用 MissionStageManager；本类仅保留用于旧回归，
 * 新功能不得再依赖。
 */
export class StageManager {
    static create(stageValue: unknown, mapValue: unknown): StageDefinition {
        const issues: string[] = [];
        if (!isRecord(stageValue)) {
            throw new StageValidationError(['Stage 根节点必须是对象']);
        }
        if (!isRecord(mapValue)) {
            throw new StageValidationError(['地图根节点必须是对象']);
        }

        const stageId = readString(stageValue, 'stageId', 'stage', issues);
        const displayName = readString(stageValue, 'displayName', 'stage', issues);
        const mapId = readString(stageValue, 'mapId', 'stage', issues);
        const mapVersion = readString(mapValue, 'version', 'map', issues);
        const runtimeStageId = readString(mapValue, 'stageId', 'map', issues);
        const runtimeMapId = readString(mapValue, 'mapId', 'map', issues);
        if (stageId && runtimeStageId && stageId !== runtimeStageId) {
            issues.push(`Stage 与地图 stageId 不一致：${stageId} / ${runtimeStageId}`);
        }
        if (mapId && runtimeMapId && mapId !== runtimeMapId) {
            issues.push(`Stage 与地图 mapId 不一致：${mapId} / ${runtimeMapId}`);
        }

        const world = readRecord(stageValue.world, 'stage.world', issues);
        const runtimeWorld = readRecord(mapValue.world, 'map.world', issues);
        const worldWidth = readPositiveNumber(world, 'width', 'stage.world', issues);
        const worldHeight = readPositiveNumber(world, 'height', 'stage.world', issues);
        const mapMinX = readFiniteNumber(runtimeWorld, 'minX', 'map.world', issues);
        const mapMinY = readFiniteNumber(runtimeWorld, 'minY', 'map.world', issues);
        const mapMaxX = readFiniteNumber(runtimeWorld, 'maxX', 'map.world', issues);
        const mapMaxY = readFiniteNumber(runtimeWorld, 'maxY', 'map.world', issues);
        if (worldWidth && mapMaxX !== null && mapMinX !== null
            && Math.abs((mapMaxX - mapMinX) - worldWidth) > 0.01) {
            issues.push('Stage world.width 与地图运行时宽度不一致');
        }
        if (worldHeight && mapMaxY !== null && mapMinY !== null
            && Math.abs((mapMaxY - mapMinY) - worldHeight) > 0.01) {
            issues.push('Stage world.height 与地图运行时高度不一致');
        }

        const navigation = readRecord(stageValue.navigation, 'stage.navigation', issues);
        const cellSize = readPositiveNumber(navigation, 'cellSize', 'stage.navigation', issues);
        const agentRadius = readPositiveNumber(
            navigation,
            'agentRadius',
            'stage.navigation',
            issues,
        );
        const defaultCost = readPositiveNumber(
            navigation,
            'defaultCost',
            'stage.navigation',
            issues,
        );
        const maxFlowCache = readPositiveNumber(
            navigation,
            'maxFlowCache',
            'stage.navigation',
            issues,
        );

        const markers = readRecord(mapValue.markers, 'map.markers', issues);
        const elements = readElements(mapValue.elements, issues);
        const obstacles = readObstacles(mapValue.obstacles, issues);
        const terrainAreas = readTerrainAreas(mapValue.terrainAreas, issues);
        const routes = readRoutes(mapValue.routes, issues);
        const source = readSource(mapValue.source, issues);

        const player = readRecord(stageValue.player, 'stage.player', issues);
        const playerSpawn = readString(player, 'spawn', 'stage.player', issues);
        const playerCommandPost = readString(
            player,
            'commandPost',
            'stage.player',
            issues,
        );
        const playerRoles = readPlayerRoles(player.squad, issues);
        const waves = readWaves(stageValue.waves, issues);
        const boss = readRecord(stageValue.boss, 'stage.boss', issues);
        const bossSpawn = readString(boss, 'spawn', 'stage.boss', issues);
        const bossRoute = isNonEmptyString(boss.route) ? boss.route : null;

        const requiredMarkers: string[] = [
            playerSpawn,
            playerCommandPost,
            ...waves.map((wave) => wave.spawn),
            bossSpawn,
        ].filter((name): name is string => Boolean(name));
        for (const wave of waves) {
            if (wave.commanderSpawn) {
                requiredMarkers.push(wave.commanderSpawn);
            }
        }
        for (const name of requiredMarkers) {
            if (!isRecord(markers[name])) {
                issues.push(`地图缺少标记 ${name}`);
                continue;
            }
            const marker = markers[name] as Record<string, unknown>;
            readFiniteNumber(marker, 'x', `marker.${name}`, issues);
            readFiniteNumber(marker, 'y', `marker.${name}`, issues);
        }
        for (const routeName of [
            ...waves.map((wave) => wave.route),
            bossRoute,
        ]) {
            if (routeName && !routes[routeName]) {
                issues.push(`地图缺少路线 ${routeName}`);
            }
        }

        if (issues.length > 0) {
            throw new StageValidationError(issues);
        }
        if (
            !stageId
            || !displayName
            || !mapId
            || !playerSpawn
            || !playerCommandPost
            || !bossSpawn
            || !worldWidth
            || !worldHeight
            || !cellSize
            || !agentRadius
            || !defaultCost
            || !maxFlowCache
            || mapMinX === null
            || mapMinY === null
            || mapMaxX === null
            || mapMaxY === null
        ) {
            throw new StageValidationError(['关卡字段读取后仍不完整']);
        }

        const runtimeMap: RuntimeMapData = {
            version: mapVersion ?? '',
            stageId,
            mapId,
            style: isNonEmptyString(mapValue.style)
                ? mapValue.style
                : '2.5d',
            ground: isNonEmptyString(mapValue.ground)
                ? mapValue.ground
                : '',
            artMode: mapValue.artMode === 'baked' ? 'baked' : 'layered',
            source,
            world: {
                width: worldWidth,
                height: worldHeight,
                minX: mapMinX,
                minY: mapMinY,
                maxX: mapMaxX,
                maxY: mapMaxY,
            },
            markers: markers as RuntimeMapData['markers'],
            elements,
            obstacles,
            terrainAreas,
            routes,
        };
        return new StageDefinition(
            stageId,
            displayName,
            mapId,
            playerSpawn,
            playerCommandPost,
            playerRoles,
            waves,
            bossSpawn,
            bossRoute,
            {
                cellSize,
                agentRadius,
                defaultCost,
                maxFlowCache: Math.max(1, Math.round(maxFlowCache)),
            },
            runtimeMap,
        );
    }
}

function readPlayerRoles(value: unknown, issues: string[]): StageMinionRole[] {
    if (!Array.isArray(value) || value.length === 0) {
        issues.push('stage.player.squad 必须是非空数组');
        return [];
    }
    const roles: StageMinionRole[] = [];
    value.forEach((entry, index) => {
        if (!isRecord(entry)) {
            issues.push(`stage.player.squad[${index}] 必须是对象`);
            return;
        }
        const role = entry.role as StageMinionRole;
        if (!MINION_ROLES.has(role)) {
            issues.push(`stage.player.squad[${index}].role 无效：${String(entry.role)}`);
            return;
        }
        const count = entry.count;
        if (!Number.isInteger(count) || (count as number) <= 0) {
            issues.push(`stage.player.squad[${index}].count 必须是正整数`);
            return;
        }
        for (let repeat = 0; repeat < (count as number); repeat += 1) {
            roles.push(role);
        }
    });
    return roles;
}

function readWaves(value: unknown, issues: string[]): StageWaveDefinition[] {
    if (!Array.isArray(value) || value.length === 0) {
        issues.push('stage.waves 必须是非空数组');
        return [];
    }
    const ids = new Set<string>();
    return value.map((entry, index) => {
        const path = `stage.waves[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: `invalid-${index}`,
                spawn: '',
                route: '',
                roles: [],
            };
        }
        const id = readString(entry, 'id', path, issues) ?? `invalid-${index}`;
        if (ids.has(id)) {
            issues.push(`${path}.id 重复：${id}`);
        }
        ids.add(id);
        const spawn = readString(entry, 'spawn', path, issues) ?? '';
        const route = readString(entry, 'route', path, issues) ?? '';
        const roles: StageMinionRole[] = [];
        if (!Array.isArray(entry.roles) || entry.roles.length === 0) {
            issues.push(`${path}.roles 必须是非空数组`);
        } else {
            entry.roles.forEach((role, roleIndex) => {
                if (!MINION_ROLES.has(role as StageMinionRole)) {
                    issues.push(`${path}.roles[${roleIndex}] 无效：${String(role)}`);
                } else {
                    roles.push(role as StageMinionRole);
                }
            });
        }
        return {
            id,
            spawn,
            route,
            roles,
            commanderSpawn: isNonEmptyString(entry.commanderSpawn)
                ? entry.commanderSpawn
                : undefined,
        };
    });
}

function readObstacles(value: unknown, issues: string[]): RuntimeMapObstacle[] {
    if (!Array.isArray(value)) {
        issues.push('map.obstacles 必须是数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `map.obstacles[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: '',
                name: '',
                type: '',
                x: 0,
                y: 0,
                width: 0,
                height: 0,
            };
        }
        return {
            id: String(entry.id ?? index),
            name: String(entry.name ?? ''),
            type: String(entry.type ?? ''),
            x: readFiniteNumber(entry, 'x', path, issues) ?? 0,
            y: readFiniteNumber(entry, 'y', path, issues) ?? 0,
            width: readPositiveNumber(entry, 'width', path, issues) ?? 0,
            height: readPositiveNumber(entry, 'height', path, issues) ?? 0,
        };
    });
}

function readElements(value: unknown, issues: string[]): RuntimeMapElement[] {
    if (!Array.isArray(value)) {
        issues.push('map.elements 必须是数组');
        return [];
    }
    const ids = new Set<string>();
    return value.map((entry, index) => {
        const path = `map.elements[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: `invalid-${index}`,
                name: '',
                type: '',
                layer: '',
                x: 0,
                y: 0,
                width: 0,
                height: 0,
                rotation: 0,
                prefab: '',
                sprite: '',
                renderMode: 'debug',
                depth: 0,
                collision: false,
                visible: false,
            };
        }
        const id = String(entry.id ?? `${path}-${index}`);
        if (ids.has(id)) {
            issues.push(`${path}.id 重复：${id}`);
        }
        ids.add(id);
        return {
            id,
            name: String(entry.name ?? id),
            type: String(entry.type ?? ''),
            layer: String(entry.layer ?? ''),
            x: readFiniteNumber(entry, 'x', path, issues) ?? 0,
            y: readFiniteNumber(entry, 'y', path, issues) ?? 0,
            width: readPositiveNumber(entry, 'width', path, issues) ?? 0,
            height: readPositiveNumber(entry, 'height', path, issues) ?? 0,
            rotation: readFiniteNumber(entry, 'rotation', path, issues) ?? 0,
            prefab: String(entry.prefab ?? ''),
            sprite: String(entry.sprite ?? ''),
            renderMode: readElementRenderMode(entry),
            depth: typeof entry.depth === 'number'
                && Number.isFinite(entry.depth)
                ? entry.depth
                : 0,
            collision: entry.collision === true,
            visible: entry.visible === true,
        };
    });
}

function readElementRenderMode(
    entry: Record<string, unknown>,
): RuntimeMapElement['renderMode'] {
    const value = entry.renderMode;
    if (value === 'baked' || value === 'sprite'
        || value === 'prefab' || value === 'debug') {
        return value;
    }
    if (isNonEmptyString(entry.prefab)) {
        return 'prefab';
    }
    if (isNonEmptyString(entry.sprite)) {
        return 'sprite';
    }
    return 'debug';
}

function readTerrainAreas(value: unknown, issues: string[]): RuntimeTerrainArea[] {
    if (!Array.isArray(value)) {
        issues.push('map.terrainAreas 必须是数组');
        return [];
    }
    return value.map((entry, index) => {
        const path = `map.terrainAreas[${index}]`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            return {
                id: '',
                name: '',
                type: '',
                cost: 1,
                points: [],
            };
        }
        const points = readPoints(entry.points, `${path}.points`, issues);
        if (points.length < 3) {
            issues.push(`${path}.points 至少需要三个点`);
        }
        return {
            id: String(entry.id ?? index),
            name: String(entry.name ?? ''),
            type: String(entry.type ?? ''),
            cost: readPositiveNumber(entry, 'cost', path, issues) ?? 1,
            points,
        };
    });
}

function readRoutes(value: unknown, issues: string[]): Record<string, RuntimeRoute> {
    if (!isRecord(value)) {
        issues.push('map.routes 必须是对象');
        return {};
    }
    const routes: Record<string, RuntimeRoute> = {};
    for (const name of Object.keys(value)) {
        const entry = value[name];
        const path = `map.routes.${name}`;
        if (!isRecord(entry)) {
            issues.push(`${path} 必须是对象`);
            continue;
        }
        const points = readPoints(entry.points, `${path}.points`, issues);
        if (points.length < 2) {
            issues.push(`${path}.points 至少需要两个点`);
        }
        routes[name] = {
            id: String(entry.id ?? name),
            name,
            type: String(entry.type ?? ''),
            points,
        };
    }
    return routes;
}

function readPoints(value: unknown, path: string, issues: string[]) {
    if (!Array.isArray(value)) {
        issues.push(`${path} 必须是数组`);
        return [];
    }
    return value.map((entry, index) => {
        if (!isRecord(entry)) {
            issues.push(`${path}[${index}] 必须是对象`);
            return { x: 0, y: 0 };
        }
        return {
            x: readFiniteNumber(entry, 'x', `${path}[${index}]`, issues) ?? 0,
            y: readFiniteNumber(entry, 'y', `${path}[${index}]`, issues) ?? 0,
        };
    });
}

function readSource(value: unknown, issues: string[]) {
    const source = readRecord(value, 'map.source', issues);
    return {
        width: readPositiveNumber(source, 'width', 'map.source', issues) ?? 0,
        height: readPositiveNumber(source, 'height', 'map.source', issues) ?? 0,
    };
}

function readRecord(value: unknown, path: string, issues: string[]) {
    if (!isRecord(value)) {
        issues.push(`${path} 必须是对象`);
        return {};
    }
    return value;
}

function readString(
    record: Record<string, unknown>,
    field: string,
    path: string,
    issues: string[],
): string | null {
    if (!isNonEmptyString(record[field])) {
        issues.push(`${path}.${field} 必须是非空字符串`);
        return null;
    }
    return record[field];
}

function readFiniteNumber(
    record: Record<string, unknown>,
    field: string,
    path: string,
    issues: string[],
): number | null {
    const value = record[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        issues.push(`${path}.${field} 必须是有限数值`);
        return null;
    }
    return value;
}

function readPositiveNumber(
    record: Record<string, unknown>,
    field: string,
    path: string,
    issues: string[],
): number | null {
    const value = readFiniteNumber(record, field, path, issues);
    if (value !== null && value <= 0) {
        issues.push(`${path}.${field} 必须大于 0`);
        return null;
    }
    return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

