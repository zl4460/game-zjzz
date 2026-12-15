import {
    Node,
    TiledMap,
    TiledMapAsset,
    TiledObjectGroup,
    UITransform,
} from 'cc';
import {
    MapElementRenderMode,
    RuntimeMapData,
    RuntimeMapElement,
    RuntimeMapMarker,
    RuntimeMapObstacle,
    RuntimeRoute,
    RuntimeTerrainArea,
} from '../models/StageModel';

interface TiledRectObject {
    id: number | string;
    name: string;
    width: number;
    height: number;
    rotation: number;
    properties: Record<string, unknown>;
    offset?: { x: number; y: number };
    points?: Array<{ x: number; y: number }>;
    polylinePoints?: Array<{ x: number; y: number }> | null;
}

/**
 * Converts the imported Cocos TiledMap object groups into the same neutral
 * runtime map contract used by navigation, spawning and mission validation.
 */
export function createRuntimeMapFromTiledMap(
    asset: TiledMapAsset,
    stageValue: Record<string, unknown>,
): RuntimeMapData {
    const node = new Node('TiledMapSpatialSource');
    node.addComponent(UITransform);
    const tiledMap = node.addComponent(TiledMap);
    tiledMap.enableCulling = false;
    tiledMap.tmxAsset = asset;

    const mapSize = tiledMap.getMapSize();
    const tileSize = tiledMap.getTileSize();
    const sourceWidth = mapSize.width * tileSize.width;
    const sourceHeight = mapSize.height * tileSize.height;
    const properties = tiledMap.getProperties() as Record<string, unknown>;
    const markers: Record<string, RuntimeMapMarker> = {};
    const elements: RuntimeMapElement[] = [];
    const obstacles: RuntimeMapObstacle[] = [];
    const terrainAreas: RuntimeTerrainArea[] = [];
    const routes: Record<string, RuntimeRoute> = {};

    const markerGroup = tiledMap.getObjectGroup('markers');
    for (const object of objectList(markerGroup)) {
        const center = rectCenter(
            object,
            markerGroup,
            sourceWidth,
            sourceHeight,
        );
        markers[object.name] = {
            id: String(object.id),
            name: object.name,
            type: objectType(object),
            x: center.x,
            y: center.y,
            width: object.width,
            height: object.height,
        };
    }

    const collisionGroup = tiledMap.getObjectGroup('collision');
    for (const object of objectList(collisionGroup)) {
        const center = rectCenter(
            object,
            collisionGroup,
            sourceWidth,
            sourceHeight,
        );
        const element: RuntimeMapElement = {
            id: object.name,
            name: object.name,
            type: objectType(object),
            layer: 'collision',
            x: center.x,
            y: center.y,
            width: object.width,
            height: object.height,
            rotation: object.rotation,
            prefab: stringProperty(object, 'prefab'),
            sprite: stringProperty(object, 'sprite'),
            renderMode: renderModeProperty(object),
            depth: numberProperty(object, 'depth'),
            collision: true,
            visible: booleanProperty(object, 'visible'),
        };
        elements.push(element);
        obstacles.push({
            id: String(object.id),
            name: object.name,
            type: element.type,
            x: element.x,
            y: element.y,
            width: element.width,
            height: element.height,
        });
    }

    const propsGroup = tiledMap.getObjectGroup('props');
    for (const object of objectList(propsGroup)) {
        const center = rectCenter(
            object,
            propsGroup,
            sourceWidth,
            sourceHeight,
        );
        elements.push({
            id: object.name,
            name: object.name,
            type: objectType(object),
            layer: 'props',
            x: center.x,
            y: center.y,
            width: object.width,
            height: object.height,
            rotation: object.rotation,
            prefab: stringProperty(object, 'prefab'),
            sprite: stringProperty(object, 'sprite'),
            renderMode: renderModeProperty(object),
            depth: numberProperty(object, 'depth'),
            collision: booleanProperty(object, 'collision'),
            visible: booleanProperty(object, 'visible'),
        });
    }

    const routeGroup = tiledMap.getObjectGroup('routes');
    for (const object of objectList(routeGroup)) {
        const points = object.polylinePoints ?? [];
        routes[object.name] = {
            id: String(object.id),
            name: object.name,
            type: objectType(object),
            points: points.map((point) => objectPoint(
                object,
                routeGroup,
                point,
                sourceWidth,
                sourceHeight,
            )),
        };
    }

    const navigationGroup = tiledMap.getObjectGroup('navigation');
    for (const object of objectList(navigationGroup)) {
        const points = object.points ?? [];
        terrainAreas.push({
            id: String(object.id),
            name: object.name,
            type: objectType(object),
            cost: numberProperty(object, 'cost', 1),
            points: points.map((point) => objectPoint(
                object,
                navigationGroup,
                point,
                sourceWidth,
                sourceHeight,
            )),
        });
    }

    const mapId = String(stageValue.mapId ?? '');
    const version = String(
        properties.configVersion
        ?? stageValue.version
        ?? '',
    );
    const result: RuntimeMapData = {
        version,
        stageId: String(stageValue.stageId ?? ''),
        mapId,
        style: String(properties.mapStyle ?? 'flat2d'),
        ground: String(properties.groundPath ?? ''),
        artMode: properties.artMode === 'baked' ? 'baked' : 'layered',
        source: {
            width: sourceWidth,
            height: sourceHeight,
        },
        world: {
            width: sourceWidth,
            height: sourceHeight,
            minX: -sourceWidth / 2,
            minY: -sourceHeight / 2,
            maxX: sourceWidth / 2,
            maxY: sourceHeight / 2,
        },
        markers,
        elements,
        obstacles,
        terrainAreas,
        routes,
    };
    node.destroy();
    return result;
}

function objectList(group: TiledObjectGroup | null): TiledRectObject[] {
    return (group?.getObjects() ?? []) as unknown as TiledRectObject[];
}

function rectCenter(
    object: TiledRectObject,
    group: TiledObjectGroup | null,
    sourceWidth: number,
    sourceHeight: number,
): { x: number; y: number } {
    const offset = object.offset ?? { x: 0, y: 0 };
    const groupOffset = group?.getPositionOffset();
    return {
        x: Number(groupOffset?.x ?? 0) + offset.x + object.width / 2
            - sourceWidth / 2,
        y: sourceHeight / 2
            - Number(groupOffset?.y ?? 0) - offset.y - object.height / 2,
    };
}

function objectPoint(
    object: TiledRectObject,
    group: TiledObjectGroup | null,
    point: { x: number; y: number },
    sourceWidth: number,
    sourceHeight: number,
): { x: number; y: number } {
    const offset = object.offset ?? { x: 0, y: 0 };
    const groupOffset = group?.getPositionOffset();
    return {
        x: Number(groupOffset?.x ?? 0) + offset.x + point.x
            - sourceWidth / 2,
        y: sourceHeight / 2
            - Number(groupOffset?.y ?? 0) - offset.y + point.y,
    };
}

function objectType(object: TiledRectObject): string {
    return String(object.properties?.kind ?? '');
}

function stringProperty(object: TiledRectObject, key: string): string {
    const value = object.properties?.[key];
    return typeof value === 'string' ? value : '';
}

function numberProperty(
    object: TiledRectObject,
    key: string,
    fallback = 0,
): number {
    const value = Number(object.properties?.[key]);
    return Number.isFinite(value) ? value : fallback;
}

function booleanProperty(object: TiledRectObject, key: string): boolean {
    const value = object.properties?.[key];
    return value === true || value === 'true' || value === 1 || value === '1';
}

function renderModeProperty(object: TiledRectObject): MapElementRenderMode {
    const value = stringProperty(object, 'renderMode');
    return value === 'baked' || value === 'sprite'
        || value === 'prefab' || value === 'debug'
        ? value
        : 'debug';
}
