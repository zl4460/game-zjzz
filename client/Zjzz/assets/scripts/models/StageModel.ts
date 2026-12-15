import {
    BattlePoint,
    BattleRole,
} from './BattleUnitModel';

export type StageMinionRole = Exclude<BattleRole, 'COMMANDER' | 'BOSS'>;
export type MapArtMode = 'baked' | 'layered';
export type MapElementRenderMode = 'baked' | 'sprite' | 'prefab' | 'debug';

export interface StageWaveDefinition {
    id: string;
    spawn: string;
    route: string;
    roles: StageMinionRole[];
    commanderSpawn?: string;
}

export interface StageNavigationDefinition {
    cellSize: number;
    agentRadius: number;
    defaultCost: number;
    maxFlowCache: number;
}

export interface RuntimeMapMarker extends BattlePoint {
    id: string;
    name: string;
    type: string;
    width: number;
    height: number;
}

export interface RuntimeMapObstacle extends BattlePoint {
    id: string;
    name: string;
    type: string;
    width: number;
    height: number;
}

export interface RuntimeMapElement extends BattlePoint {
    id: string;
    name: string;
    type: string;
    layer: string;
    width: number;
    height: number;
    rotation: number;
    prefab: string;
    sprite: string;
    renderMode: MapElementRenderMode;
    depth: number;
    collision: boolean;
    visible: boolean;
}

export interface RuntimeTerrainArea {
    id: string;
    name: string;
    type: string;
    cost: number;
    points: BattlePoint[];
}

export interface RuntimeRoute {
    id: string;
    name: string;
    type: string;
    points: BattlePoint[];
}

export interface RuntimeMapData {
    version: string;
    stageId: string;
    mapId: string;
    style?: string;
    ground?: string;
    artMode: MapArtMode;
    source: {
        width: number;
        height: number;
    };
    world: {
        width: number;
        height: number;
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
    };
    markers: Record<string, RuntimeMapMarker>;
    elements: RuntimeMapElement[];
    obstacles: RuntimeMapObstacle[];
    terrainAreas: RuntimeTerrainArea[];
    routes: Record<string, RuntimeRoute>;
}

/**
 * Validated stage contract shared by spawning, navigation and objectives.
 */
export class StageDefinition {
    readonly stageId: string;
    readonly displayName: string;
    readonly mapId: string;
    readonly playerSpawn: string;
    readonly playerCommandPost: string;
    readonly playerRoles: StageMinionRole[];
    readonly waves: StageWaveDefinition[];
    readonly bossSpawn: string;
    readonly bossRoute: string | null;
    readonly navigation: StageNavigationDefinition;
    readonly map: RuntimeMapData;

    constructor(
        stageId: string,
        displayName: string,
        mapId: string,
        playerSpawn: string,
        playerCommandPost: string,
        playerRoles: StageMinionRole[],
        waves: StageWaveDefinition[],
        bossSpawn: string,
        bossRoute: string | null,
        navigation: StageNavigationDefinition,
        map: RuntimeMapData,
    ) {
        this.stageId = stageId;
        this.displayName = displayName;
        this.mapId = mapId;
        this.playerSpawn = playerSpawn;
        this.playerCommandPost = playerCommandPost;
        this.playerRoles = [...playerRoles];
        this.waves = waves.map((wave) => ({
            ...wave,
            roles: [...wave.roles],
        }));
        this.bossSpawn = bossSpawn;
        this.bossRoute = bossRoute;
        this.navigation = { ...navigation };
        this.map = map;
    }

    marker(name: string): RuntimeMapMarker {
        const marker = this.map.markers[name];
        if (!marker) {
            throw new Error(`关卡标记不存在：${name}`);
        }
        return marker;
    }

    commandPost(faction: 'PLAYER' | 'ENEMY'): BattlePoint {
        return this.marker(
            faction === 'PLAYER' ? 'player_command' : 'enemy_command',
        );
    }
}

