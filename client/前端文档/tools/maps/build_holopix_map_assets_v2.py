#!/usr/bin/env python3
"""Turn Holopix map boards into Cocos-ready ground and map-element sprites."""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

from build_industrial_theme_assets import image_meta


CLIENT_ROOT = Path(__file__).resolve().parents[3]
DOC_ROOT = CLIENT_ROOT / '前端文档/holopix_sessions'
THEME_ROOT = (
    CLIENT_ROOT
    / 'Zjzz/assets/resources/maps/themes/industrial-wasteland-v2'
)
ELEMENT_ROOT = THEME_ROOT / 'elements'

GROUND_SOURCE = DOC_ROOT / 'p0_highway_checkpoint_clean_base_v2.png'
BUILDING_SOURCE = DOC_ROOT / 'p0_industrial_buildings_v2.png'
PROP_SOURCE = DOC_ROOT / 'p0_industrial_props_v2.png'
PREVIEW_PATH = DOC_ROOT / 'p0_industrial_selected_elements_v2.png'
MAP_PREVIEW_PATH = DOC_ROOT / 'p0_highway_checkpoint_dynamic_preview_v2.png'
RUNTIME_MAP_PATH = (
    CLIENT_ROOT
    / 'Zjzz/assets/resources/maps/p0-highway-checkpoint'
    / 'p0-highway-checkpoint.runtime.json'
)

BUILDING_CELLS = (
    ('warehouse', 0, 0),
    ('small_warehouse', 1, 0),
    ('repair_shed', 2, 0),
    ('guard_tower', 0, 1),
    ('checkpoint_gate', 1, 1),
    ('concrete_wall', 2, 1),
)

PROP_CELLS = (
    ('road_barrier', 0, 0),
    ('crates', 1, 0),
    ('fuel_tank', 2, 0),
    ('turret', 0, 1),
    ('rock_cluster', 1, 1),
    ('concrete_barrier', 2, 1),
)


def remove_connected_white_background(image: Image.Image) -> Image.Image:
    """Remove only white connected to the sheet edge, preserving interior highlights."""
    rgba = image.convert('RGBA')
    width, height = rgba.size
    pixels = rgba.load()
    connected = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def is_white(x: int, y: int) -> bool:
        red, green, blue, alpha = pixels[x, y]
        if alpha == 0:
            return True
        return (
            red >= 238
            and green >= 238
            and blue >= 238
            and max(red, green, blue) - min(red, green, blue) <= 8
        )

    def enqueue(x: int, y: int) -> None:
        index = y * width + x
        if connected[index] or not is_white(x, y):
            return
        connected[index] = 1
        queue.append((x, y))

    for x in range(width):
        enqueue(x, 0)
        enqueue(x, height - 1)
    for y in range(height):
        enqueue(0, y)
        enqueue(width - 1, y)

    while queue:
        x, y = queue.popleft()
        if x > 0:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y > 0:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)

    for y in range(height):
        offset = y * width
        for x in range(width):
            if connected[offset + x]:
                red, green, blue, _ = pixels[x, y]
                pixels[x, y] = (red, green, blue, 0)
    return rgba


def trim_with_padding(image: Image.Image, padding: int = 18) -> Image.Image:
    alpha = image.getchannel('A')
    box = alpha.point(lambda value: 255 if value > 16 else 0).getbbox()
    if not box:
        raise ValueError('元素图中没有可见像素')
    cropped = image.crop(box)
    return ImageOps.expand(
        cropped,
        border=padding,
        fill=(0, 0, 0, 0),
    )


def remove_detached_fragments(image: Image.Image) -> Image.Image:
    """Drop neighboring sheet fragments while keeping details around the main object."""
    rgba = image.convert('RGBA')
    width, height = rgba.size
    alpha = rgba.getchannel('A')
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    components: list[tuple[int, tuple[int, int, int, int]]] = []

    for y in range(height):
        for x in range(width):
            start = y * width + x
            if visited[start] or alpha_pixels[x, y] <= 16:
                continue
            queue: deque[tuple[int, int]] = deque([(x, y)])
            visited[start] = 1
            area = 0
            left = right = x
            top = bottom = y
            while queue:
                current_x, current_y = queue.popleft()
                area += 1
                left = min(left, current_x)
                right = max(right, current_x)
                top = min(top, current_y)
                bottom = max(bottom, current_y)
                for next_x, next_y in (
                    (current_x - 1, current_y),
                    (current_x + 1, current_y),
                    (current_x, current_y - 1),
                    (current_x, current_y + 1),
                ):
                    if (
                        next_x < 0
                        or next_x >= width
                        or next_y < 0
                        or next_y >= height
                    ):
                        continue
                    index = next_y * width + next_x
                    if visited[index] or alpha_pixels[next_x, next_y] <= 16:
                        continue
                    visited[index] = 1
                    queue.append((next_x, next_y))
            components.append((area, (left, top, right + 1, bottom + 1)))

    if not components:
        return rgba
    main_area, main_box = max(components, key=lambda item: item[0])
    left, top, right, bottom = main_box
    margin_x = 12
    margin_y = 12
    keep_left = left - margin_x
    keep_right = right + margin_x
    keep_top = top - margin_y
    keep_bottom = bottom + margin_y
    pixels = rgba.load()
    for area, box in components:
        if area == main_area:
            continue
        center_x = (box[0] + box[2]) / 2
        center_y = (box[1] + box[3]) / 2
        if (
            keep_left <= center_x <= keep_right
            and keep_top <= center_y <= keep_bottom
        ):
            continue
        for y in range(box[1], box[3]):
            for x in range(box[0], box[2]):
                if alpha_pixels[x, y] > 16:
                    red, green, blue, _ = pixels[x, y]
                    pixels[x, y] = (red, green, blue, 0)
    return rgba


def extract_sheet(
    source: Path,
    cells: tuple[tuple[str, int, int], ...],
    columns: int = 3,
    rows: int = 2,
) -> list[Path]:
    sheet = Image.open(source).convert('RGBA')
    width, height = sheet.size
    paths: list[Path] = []
    ELEMENT_ROOT.mkdir(parents=True, exist_ok=True)
    inset = 20
    for name, column, row in cells:
        left = round(column * width / columns) + inset
        top = round(row * height / rows) + inset
        right = round((column + 1) * width / columns) - inset
        bottom = round((row + 1) * height / rows) - inset
        cell = sheet.crop((left, top, right, bottom))
        transparent = remove_connected_white_background(cell)
        transparent = remove_detached_fragments(transparent)
        sprite = trim_with_padding(transparent)
        output = ELEMENT_ROOT / f'{name}.png'
        sprite.save(output, optimize=True)
        image_meta(output)
        paths.append(output)
    return paths


def build_ground() -> Path:
    THEME_ROOT.mkdir(parents=True, exist_ok=True)
    source = Image.open(GROUND_SOURCE).convert('RGB')
    ground = source.resize((2400, 1350), Image.Resampling.LANCZOS)
    output = THEME_ROOT / 'ground.jpg'
    ground.save(output, quality=84, optimize=True, progressive=True)
    image_meta(output)
    return output


def build_preview(paths: list[Path]) -> Path:
    canvas = Image.new('RGB', (1600, 900), (15, 22, 27))
    draw = ImageDraw.Draw(canvas)
    title_font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 34)
    label_font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 18)
    draw.text(
        (40, 24),
        'P0 工业废土 · Holopix 动态元素终选',
        font=title_font,
        fill=(235, 242, 244),
    )
    cell_width = 380
    cell_height = 256
    for index, path in enumerate(paths):
        column = index % 4
        row = index // 4
        left = 28 + column * cell_width
        top = 96 + row * cell_height
        draw.rounded_rectangle(
            (left, top, left + 350, top + 210),
            radius=12,
            fill=(27, 37, 43),
            outline=(57, 76, 84),
            width=2,
        )
        image = Image.open(path).convert('RGBA')
        image.thumbnail((310, 160), Image.Resampling.LANCZOS)
        canvas.paste(
            image,
            (
                left + (350 - image.width) // 2,
                top + (180 - image.height) // 2,
            ),
            image,
        )
        draw.text(
            (left + 18, top + 182),
            path.stem,
            font=label_font,
            fill=(200, 218, 223),
        )
    canvas.save(PREVIEW_PATH, optimize=True)
    return PREVIEW_PATH


def write_manifest(
    ground: Path,
    building_paths: list[Path],
    prop_paths: list[Path],
) -> None:
    manifest = {
        'source': 'Holopix AI board 437707',
        'generatedAt': '2026-12-08',
        'ground': str(ground.relative_to(THEME_ROOT)),
        'elements': {
            path.stem: f'elements/{path.name}'
            for path in [*building_paths, *prop_paths]
        },
        'spritePrefix': (
            'maps/themes/industrial-wasteland-v2/elements'
        ),
    }
    (THEME_ROOT / 'manifest.json').write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def build_map_preview(ground_path: Path) -> Path:
    runtime = json.loads(RUNTIME_MAP_PATH.read_text(encoding='utf-8'))
    ground = Image.open(ground_path).convert('RGBA')
    world = runtime['world']
    pixel_width, pixel_height = ground.size
    sprite_prefix = 'maps/themes/industrial-wasteland-v2/'
    for element in runtime['elements']:
        if not element['visible'] or not element['sprite']:
            continue
        relative = element['sprite'].removeprefix(sprite_prefix)
        relative = relative.removesuffix('/spriteFrame') + '.png'
        sprite_path = CLIENT_ROOT / 'Zjzz/assets/resources' / sprite_prefix / relative
        if not sprite_path.exists():
            raise FileNotFoundError(f'地图元素 Sprite 不存在：{sprite_path}')
        sprite = Image.open(sprite_path).convert('RGBA')
        center_x = (
            element['x'] - world['minX']
        ) / (world['maxX'] - world['minX']) * pixel_width
        center_y = (
            world['maxY'] - element['y']
        ) / (world['maxY'] - world['minY']) * pixel_height
        width = element['width'] / world['width'] * pixel_width
        height = element['height'] / world['height'] * pixel_height
        sprite = sprite.resize(
            (max(1, round(width)), max(1, round(height))),
            Image.Resampling.LANCZOS,
        )
        ground.alpha_composite(
            sprite,
            (
                round(center_x - sprite.width / 2),
                round(center_y - sprite.height / 2),
            ),
        )
    ground.convert('RGB').save(MAP_PREVIEW_PATH, quality=90, optimize=True)
    return MAP_PREVIEW_PATH


def main() -> None:
    ground = build_ground()
    building_paths = extract_sheet(BUILDING_SOURCE, BUILDING_CELLS)
    prop_paths = extract_sheet(PROP_SOURCE, PROP_CELLS)
    preview = build_preview([*building_paths, *prop_paths])
    write_manifest(ground, building_paths, prop_paths)
    map_preview = build_map_preview(ground)
    print(ground)
    for path in [*building_paths, *prop_paths]:
        print(path)
    print(preview)
    print(map_preview)


if __name__ == '__main__':
    main()
