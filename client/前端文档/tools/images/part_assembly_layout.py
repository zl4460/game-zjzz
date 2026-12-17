#!/usr/bin/env python3
"""Shared layout rules for normalized part-assembly sprite tooling and QA."""

from __future__ import annotations

from pathlib import Path

from PIL import Image


CANVAS_SIZE = 512
SLOT_ORDER = (
    "lower",
    "aux",
    "upper",
    "core",
    "primaryWeapon",
    "secondaryWeapon",
)
RENDER_ORDER = (
    "lower",
    "aux",
    "secondaryWeapon",
    "upper",
    "core",
    "primaryWeapon",
)
SLOT_MOUNTS = {
    "lower": (-75.5, -88.0),
    "aux": (-90.0, 127.0),
    "upper": (-42.0, 44.0),
    "core": (-4.5, 26.5),
    "primaryWeapon": (116.0, 53.0),
    "secondaryWeapon": (-164.5, 54.5),
}
SLOT_BOUNDS = {
    "lower": (-250, -250, 170, 150),
    "aux": (-250, 20, 100, 250),
    "upper": (-235, -80, 140, 235),
    "core": (-100, -60, 100, 130),
    "primaryWeapon": (-20, -60, 250, 200),
    "secondaryWeapon": (-250, -60, 40, 200),
}
SIZE_BOXES = {
    "core": {
        "S": (54, 54),
        "M": (72, 68),
        "L": (88, 82),
    },
    "upper": {
        "S": (184, 156),
        "M": (208, 178),
        "L": (264, 206),
    },
    "lower": {
        "S": (300, 140),
        "M": (328, 184),
        "L": (348, 236),
    },
    "primaryWeapon": {
        "S": (180, 150),
        "M": (212, 172),
        "L": (244, 188),
    },
    "secondaryWeapon": {
        "S": (112, 120),
        "M": (148, 144),
        "L": (160, 156),
    },
    "aux": {
        "S": (112, 112),
        "M": (136, 136),
        "L": (152, 152),
    },
}
PART_SLOTS = {
    "core-r1": "core",
    "core-r2": "core",
    "core-c1": "core",
    "core-h1": "core",
    "upper-light": "upper",
    "upper-heavy": "upper",
    "upper-reactive": "upper",
    "upper-command": "upper",
    "lower-track": "lower",
    "lower-hover": "lower",
    "lower-wheel": "lower",
    "lower-quad": "lower",
    "weapon-mg": "primaryWeapon",
    "weapon-cannon": "primaryWeapon",
    "weapon-laser": "primaryWeapon",
    "weapon-energy": "primaryWeapon",
    "weapon-missile-main": "primaryWeapon",
    "weapon-flame": "primaryWeapon",
    "weapon-missile": "secondaryWeapon",
    "secondary-grenade": "secondaryWeapon",
    "secondary-laser": "secondaryWeapon",
    "secondary-flame": "secondaryWeapon",
    "aux-repair": "aux",
    "aux-shield": "aux",
    "aux-ammo": "aux",
    "aux-radar": "aux",
}
PART_SIZES = {
    "core-r1": "S",
    "core-r2": "M",
    "core-c1": "M",
    "core-h1": "M",
    "upper-light": "S",
    "upper-heavy": "L",
    "upper-reactive": "M",
    "upper-command": "M",
    "lower-track": "M",
    "lower-hover": "S",
    "lower-wheel": "M",
    "lower-quad": "L",
    "weapon-mg": "S",
    "weapon-cannon": "M",
    "weapon-laser": "M",
    "weapon-energy": "L",
    "weapon-missile-main": "M",
    "weapon-flame": "S",
    "weapon-missile": "M",
    "secondary-grenade": "M",
    "secondary-laser": "S",
    "secondary-flame": "S",
    "aux-repair": "S",
    "aux-shield": "M",
    "aux-ammo": "S",
    "aux-radar": "S",
}
PART_CONTENT_OFFSETS = {
    "upper-light": (0, -22),
    "upper-heavy": (0, -12),
}


def visible_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    bbox = image.convert("RGBA").getchannel("A").getbbox()
    if bbox is None:
        raise ValueError("image contains no visible pixels")
    return bbox


def target_box(part_id: str) -> tuple[int, int]:
    return SIZE_BOXES[PART_SLOTS[part_id]][PART_SIZES[part_id]]


def normalized_size(
    part_id: str,
    icon_image: Image.Image,
) -> tuple[int, int]:
    bbox = visible_bbox(icon_image)
    width = bbox[2] - bbox[0]
    height = bbox[3] - bbox[1]
    box_width, box_height = target_box(part_id)
    scale = min(box_width / width, box_height / height)
    return max(1, round(width * scale)), max(1, round(height * scale))


def normalize_icon(part_id: str, icon_image: Image.Image) -> Image.Image:
    rgba = icon_image.convert("RGBA")
    crop = rgba.crop(visible_bbox(rgba))
    width, height = normalized_size(part_id, rgba)
    resized = crop.convert("RGBa").resize(
        (width, height),
        Image.Resampling.LANCZOS,
    ).convert("RGBA")
    offset = PART_CONTENT_OFFSETS.get(part_id, (0, 0))
    canvas = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(
        resized,
        (
            (CANVAS_SIZE - width) // 2 + offset[0],
            (CANVAS_SIZE - height) // 2 - offset[1],
        ),
    )
    return canvas


def world_bbox(part_id: str, image: Image.Image) -> tuple[int, int, int, int]:
    slot = PART_SLOTS[part_id]
    mount_x, mount_y = SLOT_MOUNTS[slot]
    x0, y0, x1, y1 = visible_bbox(image)
    return (
        round(mount_x + x0 - CANVAS_SIZE / 2),
        round(mount_y - (y1 - CANVAS_SIZE / 2)),
        round(mount_x + x1 - CANVAS_SIZE / 2),
        round(mount_y - (y0 - CANVAS_SIZE / 2)),
    )


def project_client_root(script_path: Path) -> Path:
    return script_path.resolve().parents[3]
