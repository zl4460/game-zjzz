#!/usr/bin/env python3
"""Legacy compatibility entry for the Holopix flat-2D checkpoint builder."""

from __future__ import annotations

import json
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image, ImageDraw

from build_industrial_theme_assets import image_meta


CLIENT_ROOT = Path(__file__).resolve().parents[3]
RESOURCE_ROOT = CLIENT_ROOT / 'Zjzz/assets/resources'
MAP_ROOT = RESOURCE_ROOT / 'maps/p0-highway-checkpoint-2d'
THEME_ROOT = RESOURCE_ROOT / 'maps/themes/flat2d-wasteland'
ELEMENT_ROOT = THEME_ROOT / 'elements'
SOURCE_TMX = (
    RESOURCE_ROOT
    / 'maps/p0-highway-checkpoint/p0-highway-checkpoint.tmx'
)
OUTPUT_TMX = MAP_ROOT / 'p0-highway-checkpoint-2d.tmx'
PREVIEW_PATH = (
    CLIENT_ROOT / '前端文档/p0-flat2d-checkpoint-elements.png'
)

STEEL_DARK = (39, 49, 54, 255)
STEEL = (76, 91, 97, 255)
STEEL_LIGHT = (118, 137, 142, 255)
ROOF = (83, 99, 104, 255)
ROOF_LIGHT = (126, 146, 148, 255)
AMBER = (223, 153, 59, 255)
CYAN = (74, 174, 196, 255)
CONCRETE = (126, 128, 118, 255)
CRATE = (111, 87, 54, 255)
TANK = (76, 116, 119, 255)
ROCK = (88, 83, 72, 255)


def canvas(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    return image, ImageDraw.Draw(image)


def plate(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    fill,
    outline=STEEL_LIGHT,
    radius: int = 8,
) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=3)


def building(name: str, width: int, height: int) -> Path:
    image, draw = canvas(width, height)
    plate(draw, (10, 10, width - 10, height - 10), STEEL_DARK, AMBER, 12)
    plate(draw, (22, 22, width - 22, height - 22), ROOF, STEEL_LIGHT, 8)
    for x in range(48, width - 28, 58):
        draw.rectangle(
            (x, 34, min(x + 34, width - 34), height - 34),
            fill=ROOF_LIGHT,
            outline=STEEL,
            width=2,
        )
    draw.rectangle(
        (width // 2 - 26, height - 32, width // 2 + 26, height - 16),
        fill=AMBER,
        outline=STEEL_DARK,
        width=2,
    )
    return save(image, name)


def repair_shed() -> Path:
    image, draw = canvas(420, 260)
    plate(draw, (8, 8, 412, 252), STEEL_DARK, AMBER, 12)
    plate(draw, (20, 20, 400, 240), (72, 91, 90, 255), STEEL_LIGHT, 8)
    for x in range(42, 380, 42):
        draw.line((x, 32, x, 226), fill=(101, 126, 124, 255), width=7)
    draw.rectangle((54, 94, 366, 174), fill=(42, 53, 56, 255), outline=CYAN, width=4)
    draw.line((76, 134, 344, 134), fill=AMBER, width=4)
    return save(image, 'repair_shed')


def guard_tower() -> Path:
    image, draw = canvas(240, 240)
    draw.ellipse((10, 10, 230, 230), fill=STEEL_DARK, outline=AMBER, width=5)
    draw.ellipse((35, 35, 205, 205), fill=STEEL, outline=STEEL_LIGHT, width=4)
    draw.ellipse((78, 78, 162, 162), fill=(31, 43, 48, 255), outline=CYAN, width=4)
    for angle_box in ((53, 107, 187, 133), (107, 53, 133, 187)):
        draw.rectangle(angle_box, fill=ROOF_LIGHT, outline=STEEL_DARK, width=2)
    return save(image, 'guard_tower')


def checkpoint_gate() -> Path:
    image, draw = canvas(520, 220)
    plate(draw, (8, 40, 150, 180), STEEL_DARK, AMBER, 8)
    plate(draw, (370, 40, 512, 180), STEEL_DARK, AMBER, 8)
    draw.rectangle((120, 82, 400, 138), fill=(95, 107, 108, 255), outline=AMBER, width=5)
    for x in range(142, 390, 42):
        draw.line((x, 92, x - 24, 128), fill=(157, 164, 157, 255), width=5)
    return save(image, 'checkpoint_gate')


def barrier(name: str, width: int = 280, height: int = 92) -> Path:
    image, draw = canvas(width, height)
    plate(draw, (8, 20, width - 8, height - 20), CONCRETE, STEEL_DARK, 10)
    for x in range(34, width - 26, 62):
        draw.line((x, 26, x - 20, height - 26), fill=AMBER, width=6)
    return save(image, name)


def crates() -> Path:
    image, draw = canvas(240, 200)
    for box in ((16, 76, 116, 184), (104, 52, 204, 160), (132, 16, 224, 116)):
        draw.rectangle(box, fill=CRATE, outline=(213, 175, 102, 255), width=4)
        draw.line((box[0], box[1], box[2], box[3]), fill=(73, 54, 35, 255), width=4)
        draw.line((box[2], box[1], box[0], box[3]), fill=(73, 54, 35, 255), width=4)
    return save(image, 'crates')


def fuel_tank() -> Path:
    image, draw = canvas(220, 220)
    draw.ellipse((12, 12, 208, 208), fill=STEEL_DARK, outline=AMBER, width=5)
    draw.ellipse((28, 28, 192, 192), fill=TANK, outline=STEEL_LIGHT, width=5)
    draw.ellipse((66, 66, 154, 154), fill=(45, 67, 70, 255), outline=CYAN, width=4)
    draw.line((110, 18, 110, 202), fill=STEEL_LIGHT, width=4)
    draw.line((18, 110, 202, 110), fill=STEEL_LIGHT, width=4)
    return save(image, 'fuel_tank')


def turret() -> Path:
    image, draw = canvas(200, 200)
    draw.ellipse((18, 18, 182, 182), fill=STEEL_DARK, outline=AMBER, width=5)
    draw.ellipse((44, 44, 156, 156), fill=STEEL, outline=STEEL_LIGHT, width=4)
    draw.rectangle((94, 18, 114, 102), fill=(145, 154, 150, 255), outline=STEEL_DARK, width=3)
    return save(image, 'turret')


def rock_cluster() -> Path:
    image, draw = canvas(260, 190)
    polygons = [
        [(18, 142), (54, 56), (118, 28), (156, 78), (132, 160)],
        [(112, 164), (172, 74), (238, 92), (226, 164)],
        [(52, 100), (86, 62), (120, 104), (94, 134)],
    ]
    for index, points in enumerate(polygons):
        draw.polygon(
            points,
            fill=ROCK,
            outline=(48, 45, 40, 255) if index else AMBER,
        )
    return save(image, 'rock_cluster')


def save(image: Image.Image, name: str) -> Path:
    ELEMENT_ROOT.mkdir(parents=True, exist_ok=True)
    path = ELEMENT_ROOT / f'{name}.png'
    image.save(path, optimize=True)
    image_meta(path)
    return path


def build_preview(paths: list[Path]) -> Path:
    preview = Image.new('RGB', (1280, 720), (20, 27, 31))
    draw = ImageDraw.Draw(preview)
    draw.rectangle((0, 0, 1280, 80), fill=(28, 38, 43))
    draw.text((36, 24), 'FLAT 2D CHECKPOINT ELEMENTS', fill=(229, 193, 112))
    for index, path in enumerate(paths):
        column = index % 4
        row = index // 4
        left = 30 + column * 310
        top = 105 + row * 270
        draw.rounded_rectangle(
            (left, top, left + 280, top + 230),
            radius=10,
            fill=(31, 42, 47),
            outline=(67, 83, 88),
            width=2,
        )
        image = Image.open(path).convert('RGBA')
        image.thumbnail((240, 170), Image.Resampling.LANCZOS)
        preview.paste(
            image,
            (left + (280 - image.width) // 2, top + 18),
            image,
        )
        draw.text((left + 18, top + 198), path.stem, fill=(171, 196, 202))
    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)
    preview.save(PREVIEW_PATH, optimize=True)
    return PREVIEW_PATH


def build_tmx() -> Path:
    tree = ET.parse(SOURCE_TMX)
    root = tree.getroot()
    properties = root.find('properties')
    if properties is None:
        raise ValueError('源 TMX 缺少地图属性')
    values = {
        'stageId': 'p0-highway-checkpoint-2d',
        'displayName': '公路检查站 2D样板',
        'mapFamily': 'flat2d-highway',
        'mapStyle': 'flat2d',
    }
    for prop in properties.findall('property'):
        name = prop.get('name')
        if name in values:
            prop.set('value', values.pop(name))
    for name, value in values.items():
        ET.SubElement(properties, 'property', {'name': name, 'value': value})
    old_prefix = 'maps/themes/industrial-wasteland-v2/elements'
    new_prefix = 'maps/themes/flat2d-wasteland/elements'
    for prop in root.findall(".//property[@name='sprite']"):
        value = prop.get('value', '')
        if value.startswith(old_prefix):
            prop.set('value', new_prefix + value[len(old_prefix):])
    ET.indent(tree, space=' ')
    MAP_ROOT.mkdir(parents=True, exist_ok=True)
    tree.write(OUTPUT_TMX, encoding='utf-8', xml_declaration=True)
    return OUTPUT_TMX


def ensure_directory_meta(path: Path) -> None:
    meta_path = path.with_suffix(path.suffix + '.meta')
    if meta_path.exists():
        return
    meta = {
        'ver': '1.2.0',
        'importer': 'directory',
        'imported': True,
        'uuid': str(uuid.uuid4()),
        'files': [],
        'subMetas': {},
        'userData': {},
    }
    meta_path.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def main() -> None:
    from build_holopix_flat2d_map import main as build_holopix_map

    build_holopix_map()


if __name__ == '__main__':
    main()
