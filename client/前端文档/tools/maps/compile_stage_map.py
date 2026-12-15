#!/usr/bin/env python3
"""Compile a Tiled TMX map and stage JSON into the Cocos runtime map format."""

from __future__ import annotations

import json
import sys
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any
from urllib.parse import unquote


def text_number(value: str) -> float:
    return float(value)


def properties(element: ET.Element) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for prop in element.findall('./properties/property'):
        name = prop.get('name')
        if not name:
            continue
        raw = prop.get('value', '')
        prop_type = prop.get('type', 'string')
        if prop_type == 'float':
            result[name] = float(raw)
        elif prop_type == 'int':
            result[name] = int(raw)
        elif prop_type == 'bool':
            result[name] = raw.lower() == 'true'
        else:
            result[name] = raw
    return result


def project_point(
    source_x: float,
    source_y: float,
    source_width: float,
    source_height: float,
    world_width: float,
    world_height: float,
) -> dict[str, float]:
    return {
        'x': round((source_x / source_width - 0.5) * world_width, 3),
        'y': round((0.5 - source_y / source_height) * world_height, 3),
    }


def object_point(
    obj: ET.Element,
    offset_x: float,
    offset_y: float,
    source_width: float,
    source_height: float,
    world_width: float,
    world_height: float,
) -> dict[str, float]:
    return project_point(
        float(obj.get('x', 0)) + offset_x,
        float(obj.get('y', 0)) + offset_y,
        source_width,
        source_height,
        world_width,
        world_height,
    )


def compile_map(stage_path: Path, tmx_path: Path, output_path: Path) -> None:
    stage = json.loads(stage_path.read_text(encoding='utf-8'))
    root = ET.parse(tmx_path).getroot()
    map_properties = properties(root)
    source_width = float(root.attrib['width']) * float(root.attrib['tilewidth'])
    source_height = float(root.attrib['height']) * float(root.attrib['tileheight'])
    world_width = float(
        stage.get('world', {}).get('width')
        or map_properties.get('worldWidth')
        or source_width
    )
    world_height = float(
        stage.get('world', {}).get('height')
        or map_properties.get('worldHeight')
        or source_height
    )
    map_style = str(map_properties.get('mapStyle', '2.5d'))
    art_mode = str(map_properties.get('artMode', 'layered'))
    ground_path = str(map_properties.get('groundPath', ''))
    ground_layer = root.find("imagelayer[@name='ground']")
    if not ground_path and ground_layer is not None:
        image = ground_layer.find('image')
        source = image.get('source', '') if image is not None else ''
        ground_path = resource_sprite_path(tmx_path, source)

    markers: dict[str, Any] = {}
    elements: list[dict[str, Any]] = []
    obstacles: list[dict[str, Any]] = []
    routes: dict[str, Any] = {}
    terrain_areas: list[dict[str, Any]] = []

    for group in root.findall('objectgroup'):
        group_name = group.get('name', '')
        for obj in group.findall('object'):
            name = obj.get('name') or f"{group_name}-{obj.get('id')}"
            obj_type = obj.get('type', '')
            center = object_point(
                obj,
                float(obj.get('width', 0)) / 2,
                float(obj.get('height', 0)) / 2,
                source_width,
                source_height,
                world_width,
                world_height,
            )
            if group_name == 'markers':
                markers[name] = {
                    'id': obj.get('id'),
                    'name': name,
                    'type': obj_type,
                    'x': center['x'],
                    'y': center['y'],
                    'width': round(
                        float(obj.get('width', 0)) / source_width * world_width,
                        3,
                    ),
                    'height': round(
                        float(obj.get('height', 0)) / source_height * world_height,
                        3,
                    ),
                }
            elif group_name == 'collision':
                props = properties(obj)
                obstacles.append({
                    'id': obj.get('id'),
                    'name': name,
                    'type': obj_type,
                    'x': center['x'],
                    'y': center['y'],
                    'width': round(
                        float(obj.get('width', 0)) / source_width * world_width,
                        3,
                    ),
                    'height': round(
                        float(obj.get('height', 0)) / source_height * world_height,
                        3,
                    ),
                })
                elements.append({
                    'id': name,
                    'name': name,
                    'type': obj_type,
                    'layer': group_name,
                    'x': center['x'],
                    'y': center['y'],
                    'width': round(
                        float(obj.get('width', 0)) / source_width * world_width,
                        3,
                    ),
                    'height': round(
                        float(obj.get('height', 0)) / source_height * world_height,
                        3,
                    ),
                    'rotation': float(obj.get('rotation', 0)),
                    'prefab': str(props.get('prefab', '')),
                    'sprite': str(props.get('sprite', '')),
                    'renderMode': str(props.get(
                        'renderMode',
                        'sprite' if props.get('visible', False) else 'debug',
                    )),
                    'depth': int(props.get('depth', 0)),
                    'collision': True,
                    'visible': bool(props.get('visible', False)),
                })
            elif group_name == 'props':
                width = round(
                    float(obj.get('width', 0)) / source_width * world_width,
                    3,
                )
                height = round(
                    float(obj.get('height', 0)) / source_height * world_height,
                    3,
                )
                if width <= 0 or height <= 0:
                    continue
                props = properties(obj)
                elements.append({
                    'id': name,
                    'name': name,
                    'type': obj_type,
                    'layer': group_name,
                    'x': center['x'],
                    'y': center['y'],
                    'width': width,
                    'height': height,
                    'rotation': float(obj.get('rotation', 0)),
                    'prefab': str(props.get('prefab', '')),
                    'sprite': str(props.get('sprite', '')),
                    'renderMode': str(props.get(
                        'renderMode',
                        'prefab' if props.get('prefab')
                        else 'sprite' if props.get('sprite')
                        else 'debug',
                    )),
                    'depth': int(props.get('depth', 0)),
                    'collision': bool(props.get('collision', False)),
                    'visible': bool(props.get('visible', False)),
                })
            elif group_name == 'routes':
                polyline = obj.find('polyline')
                if polyline is None:
                    continue
                points = []
                for token in polyline.get('points', '').split():
                    raw_x, raw_y = (float(value) for value in token.split(','))
                    points.append(object_point(
                        obj,
                        raw_x,
                        raw_y,
                        source_width,
                        source_height,
                        world_width,
                        world_height,
                    ))
                routes[name] = {
                    'id': obj.get('id'),
                    'name': name,
                    'type': obj_type,
                    'points': points,
                }
            elif group_name == 'navigation':
                polygon = obj.find('polygon')
                points = []
                if polygon is not None:
                    for token in polygon.get('points', '').split():
                        raw_x, raw_y = (float(value) for value in token.split(','))
                        points.append(object_point(
                            obj,
                            raw_x,
                            raw_y,
                            source_width,
                            source_height,
                            world_width,
                            world_height,
                        ))
                else:
                    width = float(obj.get('width', 0))
                    height = float(obj.get('height', 0))
                    for raw_x, raw_y in [
                        (0, 0),
                        (width, 0),
                        (width, height),
                        (0, height),
                    ]:
                        points.append(object_point(
                            obj,
                            raw_x,
                            raw_y,
                            source_width,
                            source_height,
                            world_width,
                            world_height,
                        ))
                props = properties(obj)
                terrain_areas.append({
                    'id': obj.get('id'),
                    'name': name,
                    'type': obj_type,
                    'cost': float(props.get('cost', 1)),
                    'points': points,
                })

    if 'player' in stage:
        required = [
            stage['player']['spawn'],
            stage['player']['commandPost'],
            *[wave['spawn'] for wave in stage.get('waves', [])],
        ]
        if stage.get('boss', {}).get('spawn'):
            required.append(stage['boss']['spawn'])
    else:
        required = [stage['playerSpawn']]
    missing = [name for name in required if name not in markers]
    if missing:
        raise ValueError(f'TMX 缺少关卡标记：{missing}')

    payload = {
        'version': '1.1.0',
        'stageId': stage['stageId'],
        'mapId': stage['mapId'],
        'style': map_style,
        'ground': ground_path,
        'artMode': art_mode,
        'source': {
            'width': source_width,
            'height': source_height,
        },
        'world': {
            'width': world_width,
            'height': world_height,
            'minX': round(-world_width / 2, 3),
            'minY': round(-world_height / 2, 3),
            'maxX': round(world_width / 2, 3),
            'maxY': round(world_height / 2, 3),
        },
        'markers': markers,
        'elements': elements,
        'obstacles': obstacles,
        'terrainAreas': terrain_areas,
        'routes': routes,
    }
    output_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    ensure_json_meta(output_path)
    print(output_path)


def ensure_json_meta(path: Path) -> None:
    meta_path = path.with_suffix(path.suffix + '.meta')
    if meta_path.exists():
        return
    meta_path.write_text(
        json.dumps({
            'ver': '2.0.1',
            'importer': 'json',
            'imported': True,
            'uuid': str(uuid.uuid4()),
            'files': ['.json'],
            'subMetas': {},
            'userData': {},
        }, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def resource_sprite_path(tmx_path: Path, source: str) -> str:
    if not source:
        return ''
    image_path = (tmx_path.parent / unquote(source)).resolve()
    for parent in image_path.parents:
        if parent.name != 'resources':
            continue
        relative = image_path.relative_to(parent).with_suffix('')
        return f"{relative.as_posix()}/spriteFrame"
    raise ValueError(f'地图底图不在 resources 下：{image_path}')


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit(
            'usage: compile_stage_map.py <stage-json> <tmx> <runtime-json>',
        )
    compile_map(
        Path(sys.argv[1]).resolve(),
        Path(sys.argv[2]).resolve(),
        Path(sys.argv[3]).resolve(),
    )


if __name__ == '__main__':
    main()
