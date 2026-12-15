#!/usr/bin/env python3
"""Build the playable flat-2D checkpoint from the Holopix v2 artwork."""

from __future__ import annotations

import json
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

from build_industrial_theme_assets import image_meta


CLIENT_ROOT = Path(__file__).resolve().parents[3]
RESOURCE_ROOT = CLIENT_ROOT / 'Zjzz/assets/resources'
DOC_ROOT = CLIENT_ROOT / '前端文档/holopix_sessions'
SOURCE_IMAGE = DOC_ROOT / 'p0_highway_checkpoint_flat2d_v2.png'
MAP_ROOT = RESOURCE_ROOT / 'maps/p0-highway-checkpoint-2d'
GROUND_PATH = MAP_ROOT / 'ground.jpg'
TILE_IMAGE = MAP_ROOT / 'editor_tile.png'
OUTPUT_TMX = MAP_ROOT / 'p0-highway-checkpoint-2d.tmx'
IMAGE_SIZE = 2048
MAP_SIZE = IMAGE_SIZE
SCALE = MAP_SIZE / IMAGE_SIZE


def px(value: float) -> float:
    return round(value * SCALE, 3)


def object_node(
    group: ET.Element,
    object_id: int,
    name: str,
    object_type: str,
    x: float,
    y: float,
    width: float = 0,
    height: float = 0,
    properties: dict[str, tuple[str, str]] | None = None,
) -> ET.Element:
    attrs = {
        'id': str(object_id),
        'name': name,
        'type': object_type,
        'x': str(px(x)),
        'y': str(px(y)),
    }
    if width > 0:
        attrs['width'] = str(px(width))
    if height > 0:
        attrs['height'] = str(px(height))
    node = ET.SubElement(group, 'object', attrs)
    all_properties = {'kind': ('string', object_type)}
    if properties:
        all_properties.update(properties)
    if all_properties:
        props = ET.SubElement(node, 'properties')
        for key, (value_type, value) in all_properties.items():
            prop_attrs = {'name': key, 'value': value}
            if value_type:
                prop_attrs['type'] = value_type
            ET.SubElement(props, 'property', prop_attrs)
    return node


def add_collision(
    group: ET.Element,
    next_id: list[int],
    name: str,
    kind: str,
    x: float,
    y: float,
    width: float,
    height: float,
    depth: int,
) -> None:
    object_node(
        group,
        next_id[0],
        name,
        kind,
        x,
        y,
        width,
        height,
        {
            'renderMode': ('string', 'baked'),
            'visible': ('bool', 'false'),
            'depth': ('int', str(depth)),
        },
    )
    next_id[0] += 1


def add_marker(
    group: ET.Element,
    next_id: list[int],
    name: str,
    marker_type: str,
    x: float,
    y: float,
    width: float = 0,
    height: float = 0,
) -> None:
    object_node(group, next_id[0], name, marker_type, x, y, width, height)
    next_id[0] += 1


def add_route(
    group: ET.Element,
    next_id: list[int],
    name: str,
    route_type: str,
    points: list[tuple[float, float]],
) -> None:
    node = ET.SubElement(group, 'object', {
        'id': str(next_id[0]),
        'name': name,
        'type': route_type,
        'x': '0',
        'y': '0',
    })
    props = ET.SubElement(node, 'properties')
    ET.SubElement(props, 'property', {
        'name': 'kind',
        'value': route_type,
    })
    polyline = ET.SubElement(node, 'polyline')
    polyline.set('points', ' '.join(
        f'{px(x)},{px(y)}' for x, y in points
    ))
    next_id[0] += 1


def add_area(
    group: ET.Element,
    next_id: list[int],
    name: str,
    area_type: str,
    points: list[tuple[float, float]],
    cost: float,
) -> None:
    node = ET.SubElement(group, 'object', {
        'id': str(next_id[0]),
        'name': name,
        'type': area_type,
        'x': '0',
        'y': '0',
    })
    props = ET.SubElement(node, 'properties')
    ET.SubElement(props, 'property', {
        'name': 'kind',
        'value': area_type,
    })
    ET.SubElement(props, 'property', {
        'name': 'cost',
        'type': 'float',
        'value': str(cost),
    })
    polygon = ET.SubElement(node, 'polygon')
    polygon.set('points', ' '.join(
        f'{px(x)},{px(y)}' for x, y in points
    ))
    next_id[0] += 1


def build_tmx() -> Path:
    MAP_ROOT.mkdir(parents=True, exist_ok=True)
    root = ET.Element('map', {
        'version': '1.0',
        'tiledversion': '1.12.2',
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'width': '32',
        'height': '32',
        'tilewidth': '64',
        'tileheight': '64',
        'infinite': '0',
        'nextlayerid': '7',
        'nextobjectid': '100',
    })
    properties = ET.SubElement(root, 'properties')
    for name, value_type, value in [
        ('stageId', 'string', 'p0-highway-checkpoint-2d'),
        ('displayName', 'string', '公路检查站 2D'),
        ('mapFamily', 'string', 'flat2d-highway'),
        ('artMode', 'string', 'baked'),
        ('mapStyle', 'string', 'flat2d'),
        (
            'groundPath',
            'string',
            'maps/p0-highway-checkpoint-2d/ground/spriteFrame',
        ),
        ('worldWidth', 'int', str(MAP_SIZE)),
        ('worldHeight', 'int', str(MAP_SIZE)),
        ('configVersion', 'string', 'p0.2'),
    ]:
        ET.SubElement(properties, 'property', {
            'name': name,
            'type': value_type,
            'value': value,
        })

    image_layer = ET.SubElement(root, 'imagelayer', {
        'id': '1',
        'name': 'ground',
        'offsetx': '0',
        'offsety': '0',
    })
    ET.SubElement(image_layer, 'image', {
        'source': 'ground.jpg',
        'width': str(IMAGE_SIZE),
        'height': str(IMAGE_SIZE),
    })
    tileset = ET.SubElement(root, 'tileset', {
        'firstgid': '1',
        'name': 'editor_grid',
        'tilewidth': '64',
        'tileheight': '64',
        'tilecount': '1',
        'columns': '1',
    })
    ET.SubElement(tileset, 'image', {
        'source': 'editor_tile.png',
        'width': '64',
        'height': '64',
    })

    collision = ET.SubElement(root, 'objectgroup', {
        'id': '2',
        'name': 'collision',
        'color': '#d95763',
    })
    collision_id = [1]
    for entry in [
        ('warehouse_west', 'building', 245, 315, 440, 345, 20),
        ('repair_shed', 'building', 695, 360, 180, 255, 22),
        ('container_yard_north', 'container', 265, 180, 275, 150, 8),
        ('container_yard_center', 'container', 650, 175, 330, 160, 8),
        ('checkpoint_service', 'building', 1205, 125, 135, 185, 24),
        ('checkpoint_tower_west', 'tower', 1180, 580, 135, 190, 34),
        ('checkpoint_tower_east', 'tower', 1620, 660, 175, 205, 34),
        ('canal_east', 'water', 1835, 405, 190, 1640, 0),
        ('container_yard_west', 'container', 255, 720, 285, 350, 9),
        ('warehouse_south_west', 'building', 145, 1470, 275, 335, 21),
        ('warehouse_east', 'building', 1460, 1235, 355, 630, 23),
        ('container_yard_east', 'container', 1535, 1120, 230, 450, 10),
        ('rock_north_west', 'rock', 0, 0, 390, 145, 2),
        ('rock_north_east', 'rock', 1040, 0, 1000, 105, 2),
        ('rock_west', 'rock', 0, 130, 92, 1920, 2),
        ('rock_south', 'rock', 0, 1935, 2048, 113, 2),
        ('rock_east', 'rock', 1995, 0, 53, 2048, 2),
        ('cargo_center', 'crates', 650, 605, 105, 105, 12),
        ('road_barrier_west', 'barrier', 875, 775, 100, 32, 18),
        ('road_barrier_east', 'barrier', 1515, 900, 105, 32, 18),
    ]:
        add_collision(collision, collision_id, *entry)

    markers = ET.SubElement(root, 'objectgroup', {
        'id': '3',
        'name': 'markers',
        'color': '#64c8ff',
    })
    marker_id = [200]
    for entry in [
        ('player_spawn', 'spawn', 800, 1770, 0, 0),
        ('player_command', 'command', 760, 1635, 0, 0),
        ('patrol_1', 'enemy_spawn', 345, 905, 0, 0),
        ('patrol_2', 'enemy_spawn', 760, 1485, 0, 0),
        ('patrol_3', 'enemy_spawn', 1640, 1410, 0, 0),
        ('wave_1_spawn', 'wave_spawn', 1080, 1420, 0, 0),
        ('wave_2_spawn', 'wave_spawn', 1280, 1090, 0, 0),
        ('wave_3_spawn', 'wave_spawn', 1470, 855, 0, 0),
        ('enemy_command', 'command', 1550, 620, 0, 0),
        ('boss_spawn', 'boss_spawn', 1710, 330, 0, 0),
        ('checkpoint_gate', 'objective', 1460, 760, 0, 0),
        ('checkpoint_area', 'zone', 1390, 560, 530, 430),
        ('extract_main', 'extraction', 1690, 255, 220, 170),
        ('supply_garage', 'supply', 345, 940, 0, 0),
        ('supply_road', 'supply', 845, 1510, 0, 0),
        ('supply_warehouse', 'supply', 1610, 1460, 0, 0),
    ]:
        add_marker(markers, marker_id, *entry)

    routes = ET.SubElement(root, 'objectgroup', {
        'id': '4',
        'name': 'routes',
        'color': '#8cd990',
    })
    route_id = [300]
    for entry in [
        (
            'main_advance',
            'route',
            [(800, 1770), (870, 1570), (980, 1390), (1110, 1210),
             (1240, 1030), (1360, 875), (1460, 760), (1550, 620),
             (1650, 430), (1710, 330)],
        ),
        (
            'west_flank',
            'route',
            [(800, 1770), (610, 1600), (520, 1370), (630, 1170),
             (850, 1040), (1080, 930), (1320, 835), (1460, 760)],
        ),
        ('patrol_route_1', 'patrol', [(345, 905), (520, 900), (555, 1030), (420, 1090), (345, 905)]),
        ('patrol_route_2', 'patrol', [(760, 1485), (890, 1420), (970, 1510), (850, 1590), (760, 1485)]),
        ('patrol_route_3', 'patrol', [(1640, 1410), (1780, 1370), (1850, 1480), (1700, 1540), (1640, 1410)]),
        ('boss_route', 'patrol', [(1710, 330), (1800, 280), (1870, 390), (1760, 470), (1710, 330)]),
    ]:
        add_route(routes, route_id, *entry)

    navigation = ET.SubElement(root, 'objectgroup', {
        'id': '5',
        'name': 'navigation',
        'color': '#7ed6a7',
    })
    area_id = [400]
    add_area(navigation, area_id, 'rough_ground', 'rough', [
        (0, 0), (2048, 0), (2048, 2048), (0, 2048),
    ], 1.18)
    add_area(navigation, area_id, 'main_road', 'road', [
        (650, 2048), (930, 2048), (1130, 1450), (1320, 1100),
        (1480, 760), (1680, 400), (2048, 0), (2048, 300),
        (1750, 650), (1590, 940), (1420, 1250), (1210, 1580),
        (1040, 2048),
    ], 1.0)
    add_area(navigation, area_id, 'south_parking', 'concrete', [
        (60, 1510), (600, 1510), (600, 2020), (30, 2020),
    ], 1.02)

    ET.indent(root, space=' ')
    MAP_ROOT.mkdir(parents=True, exist_ok=True)
    ET.ElementTree(root).write(
        OUTPUT_TMX,
        encoding='utf-8',
        xml_declaration=True,
    )
    return OUTPUT_TMX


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


def main() -> None:
    if not SOURCE_IMAGE.exists():
        raise FileNotFoundError(SOURCE_IMAGE)
    MAP_ROOT.mkdir(parents=True, exist_ok=True)
    image = Image.open(SOURCE_IMAGE).convert('RGB')
    image.save(
        GROUND_PATH,
        quality=92,
        optimize=True,
        progressive=True,
    )
    if not GROUND_PATH.with_suffix(
        GROUND_PATH.suffix + '.meta',
    ).exists():
        image_meta(GROUND_PATH)
    tile = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    tile.save(TILE_IMAGE, optimize=True)
    if not TILE_IMAGE.with_suffix(
        TILE_IMAGE.suffix + '.meta',
    ).exists():
        image_meta(TILE_IMAGE)
    ensure_json_meta(OUTPUT_TMX)
    print(GROUND_PATH)
    print(build_tmx())


if __name__ == '__main__':
    main()
