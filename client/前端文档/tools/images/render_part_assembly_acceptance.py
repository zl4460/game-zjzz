#!/usr/bin/env python3
"""Render representative six-slot assemblies using the real READY sprites."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from part_assembly_layout import (
    CANVAS_SIZE,
    RENDER_ORDER,
    SLOT_BOUNDS,
    SLOT_MOUNTS,
    SLOT_ORDER,
    project_client_root,
    visible_bbox,
    world_bbox,
)


SCRIPT_PATH = Path(__file__).resolve()
CLIENT_ROOT = project_client_root(SCRIPT_PATH)
SPRITE_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/PartAssembly"
DEFAULT_OUTPUT = CLIENT_ROOT / "前端文档/part_assembly_acceptance/overview.jpg"
FONT_PATH = "/System/Library/Fonts/PingFang.ttc"
COMBINATIONS = (
    (
        "默认通用",
        {
            "lower": "lower-track",
            "aux": "aux-repair",
            "upper": "upper-heavy",
            "core": "core-r2",
            "primaryWeapon": "weapon-cannon",
            "secondaryWeapon": "weapon-missile",
        },
    ),
    (
        "轮式反应装甲",
        {
            "lower": "lower-wheel",
            "aux": "aux-shield",
            "upper": "upper-reactive",
            "core": "core-c1",
            "primaryWeapon": "weapon-laser",
            "secondaryWeapon": "secondary-grenade",
        },
    ),
    (
        "悬浮轻装",
        {
            "lower": "lower-hover",
            "aux": "aux-ammo",
            "upper": "upper-light",
            "core": "core-r1",
            "primaryWeapon": "weapon-mg",
            "secondaryWeapon": "secondary-laser",
        },
    ),
    (
        "四足指挥炮塔",
        {
            "lower": "lower-quad",
            "aux": "aux-shield",
            "upper": "upper-command",
            "core": "core-h1",
            "primaryWeapon": "weapon-missile-main",
            "secondaryWeapon": "secondary-flame",
        },
    ),
    (
        "履带重炮",
        {
            "lower": "lower-track",
            "aux": "aux-radar",
            "upper": "upper-heavy",
            "core": "core-h1",
            "primaryWeapon": "weapon-energy",
            "secondaryWeapon": "secondary-flame",
        },
    ),
    (
        "四足重炮",
        {
            "lower": "lower-quad",
            "aux": "aux-ammo",
            "upper": "upper-heavy",
            "core": "core-r2",
            "primaryWeapon": "weapon-energy",
            "secondaryWeapon": "weapon-missile",
        },
    ),
    (
        "履带均衡",
        {
            "lower": "lower-track",
            "aux": "aux-radar",
            "upper": "upper-reactive",
            "core": "core-c1",
            "primaryWeapon": "weapon-flame",
            "secondaryWeapon": "secondary-flame",
        },
    ),
    (
        "全轻量",
        {
            "lower": "lower-hover",
            "aux": "aux-repair",
            "upper": "upper-light",
            "core": "core-r1",
            "primaryWeapon": "weapon-mg",
            "secondaryWeapon": "secondary-laser",
        },
    ),
)


def composite(selection: dict[str, str]) -> Image.Image:
    canvas = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
    for slot in RENDER_ORDER:
        part_id = selection[slot]
        sprite = Image.open(SPRITE_ROOT / f"{part_id}.png").convert("RGBA")
        x0, y0, x1, y1 = visible_bbox(sprite)
        mount_x, mount_y = SLOT_MOUNTS[slot]
        canvas.alpha_composite(
            sprite.crop((x0, y0, x1, y1)),
            (round(x0 + mount_x), round(y0 - mount_y)),
        )
    return canvas


def render_overview(output: Path) -> None:
    cell_width = 536
    cell_height = 566
    columns = 2
    rows = (len(COMBINATIONS) + columns - 1) // columns
    board = Image.new(
        "RGBA",
        (cell_width * columns, cell_height * rows),
        (11, 16, 22, 255),
    )
    draw = ImageDraw.Draw(board)
    font = (
        ImageFont.truetype(FONT_PATH, 15)
        if Path(FONT_PATH).exists()
        else ImageFont.load_default()
    )
    for index, (name, selection) in enumerate(COMBINATIONS):
        for slot in SLOT_ORDER:
            part_id = selection[slot]
            sprite = Image.open(SPRITE_ROOT / f"{part_id}.png")
            x0, y0, x1, y1 = world_bbox(part_id, sprite)
            bounds = SLOT_BOUNDS[slot]
            assert x0 >= bounds[0] and y0 >= bounds[1]
            assert x1 <= bounds[2] and y1 <= bounds[3]
        tile = Image.new("RGBA", (512, 512), (20, 28, 36, 255))
        tile_draw = ImageDraw.Draw(tile)
        for axis in range(0, 513, 64):
            tile_draw.line((axis, 0, axis, 512), fill=(32, 44, 55, 255))
            tile_draw.line((0, axis, 512, axis), fill=(32, 44, 55, 255))
        tile.alpha_composite(composite(selection))
        x = (index % columns) * cell_width + 12
        y = (index // columns) * cell_height + 10
        board.paste(tile, (x, y))
        draw.rectangle(
            (x, y, x + 511, y + 511),
            outline=(76, 107, 126, 255),
            width=2,
        )
        draw.text(
            (x + 4, y + 520),
            name,
            fill=(235, 241, 245, 255),
            font=font,
        )
    output.parent.mkdir(parents=True, exist_ok=True)
    board.convert("RGB").save(
        output,
        quality=94,
        subsampling=0,
        optimize=True,
    )
    print(output)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    render_overview(args.output)


if __name__ == "__main__":
    main()
