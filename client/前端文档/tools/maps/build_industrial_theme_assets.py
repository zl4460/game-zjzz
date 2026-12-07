#!/usr/bin/env python3
"""Build the reusable industrial-wasteland terrain and modular map elements."""

from __future__ import annotations

import json
import math
import random
import uuid
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


CLIENT_ROOT = Path(__file__).resolve().parents[3]
THEME_ROOT = (
    CLIENT_ROOT
    / 'Zjzz/assets/resources/maps/themes/industrial-wasteland'
)
DOC_ROOT = CLIENT_ROOT / '前端文档/holopix_sessions'
SCALE = 2
BASE_WIDTH = 2400
BASE_HEIGHT = 1350

DIRT = (139, 122, 96)
DIRT_DARK = (104, 91, 75)
DIRT_LIGHT = (170, 149, 115)
ROAD = (55, 62, 67)
ROAD_EDGE = (193, 177, 142)
CONCRETE = (111, 120, 121)
ROCK = (75, 82, 84)
ROCK_DARK = (49, 56, 58)
WATER = (43, 97, 119)
BLUE = (49, 111, 135)
ORANGE = (222, 126, 49)
STEEL = (88, 103, 109)
STEEL_DARK = (48, 59, 64)
STEEL_LIGHT = (145, 157, 160)
ROOF = (72, 87, 94)
ROOF_LIGHT = (105, 122, 129)


def sp(value: float) -> int:
    return round(value * SCALE)


def polygon(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[float, float]],
    fill,
    outline=None,
    width: int = 1,
) -> None:
    draw.polygon(
        [(sp(x), sp(y)) for x, y in points],
        fill=fill,
        outline=outline,
        width=sp(width),
    )


def rectangle(
    draw: ImageDraw.ImageDraw,
    box: tuple[float, float, float, float],
    fill,
    outline=None,
    width: int = 1,
    radius: int = 0,
) -> None:
    scaled = tuple(sp(value) for value in box)
    draw.rounded_rectangle(
        scaled,
        radius=sp(radius),
        fill=fill,
        outline=outline,
        width=sp(width),
    )


def new_element(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new('RGBA', (width * SCALE, height * SCALE), (0, 0, 0, 0))
    return image, ImageDraw.Draw(image)


def finish_element(image: Image.Image, name: str) -> Path:
    folder = THEME_ROOT / 'elements'
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f'{name}.png'
    image.resize(
        (image.width // SCALE, image.height // SCALE),
        Image.Resampling.LANCZOS,
    ).save(path, optimize=True)
    return path


def building(
    name: str,
    width: int,
    height: int,
    *,
    roof_color=ROOF,
    wall_color=STEEL,
    ridge_vertical: bool = False,
    vents: int = 2,
    doors: int = 1,
) -> Path:
    image, draw = new_element(width, height)
    side = 15
    roof_pad = 8
    rectangle(
        draw,
        (12, 18, width - 2, height - 2),
        (19, 24, 26, 80),
        radius=5,
    )
    polygon(
        draw,
        [(8, 18), (width - side, 18), (width - 8, 32),
         (width - 35, height - 8), (8, height - 8)],
        wall_color,
        STEEL_DARK,
        2,
    )
    polygon(
        draw,
        [(8, 18), (width - side, 18), (width - side - 10, 32),
         (18, 32)],
        STEEL_LIGHT,
    )
    polygon(
        draw,
        [(width - side, 18), (width - 8, 32),
         (width - 35, height - 8), (width - side, height - 8)],
        (61, 73, 78),
    )
    rectangle(
        draw,
        (18, 26, width - 30, height - 18),
        roof_color,
        (42, 51, 55),
        2,
        2,
    )
    line_color = (92, 108, 114)
    if ridge_vertical:
        for x in range(34, width - 38, 24):
            draw.line(
                (sp(x), sp(32), sp(x), sp(height - 24)),
                fill=line_color,
                width=sp(1),
            )
    else:
        for y in range(42, height - 24, 20):
            draw.line(
                (sp(26), sp(y), sp(width - 40), sp(y)),
                fill=line_color,
                width=sp(1),
            )
    for index in range(vents):
        x = width - 92 + index * 32
        rectangle(draw, (x, 40, x + 20, 60), (75, 82, 83), (35, 43, 45), 1, 2)
        draw.ellipse(
            (sp(x + 4), sp(44), sp(x + 16), sp(56)),
            outline=(176, 188, 190),
            width=sp(1),
        )
    for index in range(doors):
        door_width = min(74, (width - 100) / max(1, doors))
        x = 32 + index * (door_width + 18)
        rectangle(
            draw,
            (x, height - 48, x + door_width, height - 24),
            (46, 54, 57),
            (24, 30, 32),
            2,
            2,
        )
        rectangle(
            draw,
            (x + 5, height - 42, x + door_width - 5, height - 30),
            (99, 78, 45),
        )
    rectangle(draw, (24, 34, 36, height - 26), ORANGE)
    return finish_element(image, name)


def guard_tower() -> Path:
    image, draw = new_element(110, 130)
    rectangle(draw, (15, 112, 98, 124), (19, 24, 26, 80), radius=5)
    polygon(
        draw,
        [(32, 30), (78, 30), (94, 98), (18, 98)],
        STEEL,
        STEEL_DARK,
        2,
    )
    polygon(
        draw,
        [(20, 20), (82, 20), (99, 34), (36, 34)],
        STEEL_LIGHT,
    )
    rectangle(draw, (26, 27, 84, 55), ROOF, STEEL_DARK, 2, 2)
    rectangle(draw, (39, 35, 71, 52), (24, 39, 45), ORANGE, 1, 1)
    for x in (18, 90):
        rectangle(draw, (x, 48, x + 8, 118), STEEL_DARK, None, 1, 1)
    rectangle(draw, (49, 68, 61, 92), ORANGE)
    return finish_element(image, 'guard_tower')


def checkpoint_gate() -> Path:
    image, draw = new_element(320, 90)
    rectangle(draw, (20, 72, 300, 82), (18, 23, 25, 85), radius=4)
    for x in (24, 250):
        rectangle(draw, (x, 22, x + 46, 72), STEEL, STEEL_DARK, 2, 3)
        rectangle(draw, (x + 10, 32, x + 36, 45), (31, 47, 52), ORANGE, 1, 1)
    rectangle(draw, (72, 28, 248, 68), (103, 55, 32), (36, 42, 43), 3, 2)
    for x in range(84, 246, 26):
        draw.line((sp(x), sp(31), sp(x + 16), sp(65)), fill=(224, 210, 185), width=sp(5))
    rectangle(draw, (74, 24, 248, 34), STEEL_DARK)
    rectangle(draw, (154, 17, 168, 28), ORANGE)
    return finish_element(image, 'checkpoint_gate')


def road_barrier() -> Path:
    image, draw = new_element(180, 64)
    rectangle(draw, (12, 43, 170, 57), (18, 23, 25, 80), radius=4)
    polygon(draw, [(15, 23), (166, 23), (151, 53), (28, 53)], (125, 132, 130), (50, 56, 57), 2)
    for x in range(30, 154, 28):
        polygon(draw, [(x, 26), (x + 14, 26), (x + 5, 50), (x - 9, 50)], (207, 117, 46))
    rectangle(draw, (20, 16, 35, 24), ORANGE)
    rectangle(draw, (145, 16, 160, 24), ORANGE)
    return finish_element(image, 'road_barrier')


def crates() -> Path:
    image, draw = new_element(140, 100)
    colors = [(137, 75, 48), (57, 108, 128), (104, 98, 76)]
    for row in range(2):
        for column in range(3):
            x = 12 + column * 40
            y = 16 + row * 34
            rectangle(draw, (x + 4, y + 6, x + 36, y + 30), (18, 23, 25, 80), radius=2)
            rectangle(draw, (x, y, x + 34, y + 26), colors[(row + column) % 3], (37, 44, 46), 2, 2)
            draw.line((sp(x + 5), sp(y + 5), sp(x + 29), sp(y + 21)), fill=(204, 188, 154), width=sp(1))
    return finish_element(image, 'crates')


def fuel_tank() -> Path:
    image, draw = new_element(130, 130)
    draw.ellipse((sp(16), sp(76), sp(116), sp(112)), fill=(20, 25, 27, 85))
    rectangle(draw, (25, 42, 105, 92), (79, 91, 96), (38, 47, 50), 3, 12)
    draw.ellipse((sp(25), sp(25), sp(105), sp(62)), fill=(120, 135, 139), outline=(44, 54, 57), width=sp(3))
    draw.ellipse((sp(38), sp(33), sp(92), sp(53)), fill=(89, 105, 110))
    rectangle(draw, (58, 19, 72, 38), ORANGE, (60, 48, 34), 1, 3)
    return finish_element(image, 'fuel_tank')


def concrete_wall() -> Path:
    image, draw = new_element(200, 70)
    rectangle(draw, (8, 46, 192, 64), (18, 23, 25, 75), radius=3)
    polygon(draw, [(8, 18), (190, 18), (180, 52), (18, 52)], CONCRETE, (55, 62, 63), 2)
    polygon(draw, [(8, 18), (190, 18), (182, 27), (16, 27)], (158, 163, 158))
    for x in range(24, 178, 34):
        draw.line((sp(x), sp(30), sp(x - 8), sp(49)), fill=(72, 78, 77), width=sp(2))
    return finish_element(image, 'concrete_wall')


def turret() -> Path:
    image, draw = new_element(120, 120)
    draw.ellipse((sp(14), sp(75), sp(106), sp(108)), fill=(18, 23, 25, 80))
    draw.ellipse((sp(28), sp(50), sp(92), sp(92)), fill=STEEL_DARK, outline=STEEL_LIGHT, width=sp(2))
    polygon(draw, [(41, 36), (83, 36), (92, 77), (32, 77)], STEEL, STEEL_DARK, 2)
    rectangle(draw, (55, 17, 68, 50), (112, 120, 122), (42, 50, 53), 2, 3)
    rectangle(draw, (78, 61, 104, 72), ORANGE)
    return finish_element(image, 'turret')


def warehouse() -> Path:
    return building(
        'warehouse',
        640,
        330,
        ridge_vertical=False,
        vents=3,
        doors=2,
    )


def repair_shed() -> Path:
    return building(
        'repair_shed',
        360,
        240,
        roof_color=(58, 79, 87),
        ridge_vertical=True,
        vents=1,
        doors=1,
    )


def small_warehouse() -> Path:
    return building(
        'small_warehouse',
        460,
        280,
        roof_color=(75, 86, 88),
        ridge_vertical=False,
        vents=2,
        doors=1,
    )


def draw_ground() -> Path:
    random.seed(20261208)
    image = Image.new('RGB', (BASE_WIDTH, BASE_HEIGHT), DIRT)
    draw = ImageDraw.Draw(image)
    for _ in range(12000):
        x = random.randrange(BASE_WIDTH)
        y = random.randrange(BASE_HEIGHT)
        radius = random.choice((1, 1, 1, 2, 3))
        color = random.choice((DIRT_DARK, DIRT_LIGHT, (126, 112, 91)))
        draw.ellipse((x, y, x + radius, y + radius), fill=color)

    polygon(draw, [(0, 0), (420, 0), (300, 1350), (0, 1350)], ROCK_DARK)
    polygon(draw, [(0, 0), (260, 0), (210, 1350), (0, 1350)], ROCK)
    polygon(draw, [(2110, 0), (2400, 0), (2400, 1350), (2210, 1350), (2290, 720)], ROCK)
    polygon(draw, [(2300, 0), (2400, 0), (2400, 1350), (2260, 1350)], ROCK_DARK)

    polygon(
        draw,
        [(0, 1350), (0, 1220), (890, 410), (1120, 230), (1530, 230),
         (2080, 0), (2400, 0), (2400, 235), (2110, 235),
         (1570, 455), (1110, 475), (920, 620), (310, 1350)],
        ROAD_EDGE,
    )
    polygon(
        draw,
        [(0, 1350), (0, 1260), (915, 470), (1140, 290), (1530, 290),
         (2085, 64), (2400, 64), (2400, 180), (2118, 180),
         (1580, 405), (1120, 420), (955, 575), (385, 1350)],
        ROAD,
    )
    for offset in range(90, 1800, 135):
        x1 = 1190 - offset * 0.53
        y1 = 1350 - offset * 0.78
        draw.line((x1, y1, x1 + 42, y1 - 28), fill=(213, 186, 115), width=5)
    draw.line((8, 1330, 1020, 400, 1570, 350), fill=(224, 216, 191), width=3)

    polygon(
        draw,
        [(1980, 80), (2400, 130), (2400, 1050), (2040, 1010)],
        WATER,
        outline=(59, 53, 43),
        width=8,
    )
    for offset in range(0, 880, 42):
        draw.arc(
            (2050 + offset * 0.04, 170 + offset, 2330, 250 + offset),
            190,
            340,
            fill=(91, 161, 184),
            width=3,
        )

    rectangle(draw, (1500, 170, 1900, 430), (104, 111, 109), (70, 75, 73), 4, 12)
    rectangle(draw, (1515, 185, 1885, 415), (126, 129, 122), None, 1, 8)
    rectangle(draw, (420, 1000, 960, 1280), (105, 111, 107), (68, 73, 71), 3, 14)
    for x in range(500, 920, 80):
        draw.line((x, 1040, x + 20, 1230), fill=(78, 83, 80), width=4)

    for x, y, radius in [
        (360, 280, 28),
        (430, 360, 20),
        (520, 250, 24),
        (2090, 1120, 34),
        (2160, 1180, 25),
        (1840, 1170, 30),
    ]:
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=ROCK_DARK)
        draw.ellipse(
            (x - radius + 5, y - radius + 5, x + radius - 7, y + radius - 8),
            fill=(102, 107, 105),
        )

    image = image.filter(ImageFilter.GaussianBlur(0.35))
    folder = THEME_ROOT
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / 'ground.jpg'
    image.save(path, quality=88, optimize=True, progressive=True)
    return path


def image_meta(path: Path) -> None:
    image = Image.open(path)
    width, height = image.size
    uuid_value = str(uuid.uuid4())
    has_alpha = image.mode in ('RGBA', 'LA') or 'transparency' in image.info
    sprite_uuid = f'{uuid_value}@f9941'
    texture_uuid = f'{uuid_value}@6c48a'
    meta = {
        'ver': '1.0.27',
        'importer': 'image',
        'imported': True,
        'uuid': uuid_value,
        'files': [path.suffix, '.json'],
        'subMetas': {
            '6c48a': {
                'importer': 'texture',
                'uuid': texture_uuid,
                'displayName': path.stem,
                'id': '6c48a',
                'name': 'texture',
                'userData': {
                    'wrapModeS': 'clamp-to-edge',
                    'wrapModeT': 'clamp-to-edge',
                    'minfilter': 'linear',
                    'magfilter': 'linear',
                    'mipfilter': 'none',
                    'anisotropy': 0,
                    'isUuid': True,
                    'imageUuidOrDatabaseUri': uuid_value,
                    'visible': False,
                },
                'ver': '1.0.22',
                'imported': True,
                'files': ['.json'],
                'subMetas': {},
            },
            'f9941': {
                'importer': 'sprite-frame',
                'uuid': sprite_uuid,
                'displayName': path.stem,
                'id': 'f9941',
                'name': 'spriteFrame',
                'userData': {
                    'trimThreshold': 1,
                    'rotated': False,
                    'offsetX': 0,
                    'offsetY': 0,
                    'trimX': 0,
                    'trimY': 0,
                    'width': width,
                    'height': height,
                    'rawWidth': width,
                    'rawHeight': height,
                    'borderTop': 0,
                    'borderBottom': 0,
                    'borderLeft': 0,
                    'borderRight': 0,
                    'packable': False,
                    'pixelsToUnit': 100,
                    'pivotX': 0.5,
                    'pivotY': 0.5,
                    'meshType': 0,
                    'vertices': {
                        'rawPosition': [
                            -width / 2,
                            -height / 2,
                            0,
                            width / 2,
                            -height / 2,
                            0,
                            -width / 2,
                            height / 2,
                            0,
                            width / 2,
                            height / 2,
                            0,
                        ],
                        'indexes': [0, 1, 2, 2, 1, 3],
                        'uv': [0, height, width, height, 0, 0, width, 0],
                        'nuv': [0, 0, 1, 0, 0, 1, 1, 1],
                        'minPos': [-width / 2, -height / 2, 0],
                        'maxPos': [width / 2, height / 2, 0],
                    },
                    'isUuid': True,
                    'imageUuidOrDatabaseUri': texture_uuid,
                    'atlasUuid': '',
                    'trimType': 'none',
                },
                'ver': '1.0.12',
                'imported': True,
                'files': ['.json'],
                'subMetas': {},
            },
        },
        'userData': {
            'type': 'sprite-frame',
            'fixAlphaTransparencyArtifacts': False,
            'hasAlpha': has_alpha,
            'redirect': texture_uuid,
        },
    }
    path.with_suffix(path.suffix + '.meta').write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def contact_sheet(paths: list[Path]) -> Path:
    canvas = Image.new('RGB', (1600, 900), (16, 22, 27))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 22)
    draw.text((40, 28), '工业废土地图模块 · 可复用元素集', font=ImageFont.truetype(
        '/System/Library/Fonts/PingFang.ttc',
        36,
    ), fill=(238, 243, 244))
    cell_width = 380
    cell_height = 250
    for index, path in enumerate(paths):
        column = index % 4
        row = index // 4
        left = 30 + column * cell_width
        top = 100 + row * cell_height
        rectangle_box = (left, top, left + 350, top + 200)
        draw.rounded_rectangle(rectangle_box, radius=12, fill=(27, 37, 43), outline=(54, 72, 80), width=2)
        image = Image.open(path).convert('RGBA')
        image.thumbnail((310, 155), Image.Resampling.LANCZOS)
        canvas.paste(
            image,
            (left + (350 - image.width) // 2, top + 20),
            image,
        )
        draw.text((left + 18, top + 170), path.stem, font=font, fill=(203, 218, 222))
    output = DOC_ROOT / 'industrial_wasteland_element_catalog.png'
    canvas.save(output, optimize=True)
    return output


def main() -> None:
    DOC_ROOT.mkdir(parents=True, exist_ok=True)
    paths = [
        warehouse(),
        small_warehouse(),
        repair_shed(),
        guard_tower(),
        checkpoint_gate(),
        road_barrier(),
        crates(),
        fuel_tank(),
        concrete_wall(),
        turret(),
    ]
    ground = draw_ground()
    for path in [ground, *paths]:
        image_meta(path)
    print(ground)
    for path in paths:
        print(path)
    print(contact_sheet(paths))


if __name__ == '__main__':
    main()
