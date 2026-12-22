#!/usr/bin/env python3
"""Import Holopix multi-direction sheets without rotating generated views."""

from __future__ import annotations

import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from build_loadout_batch_assets import (
    ensure_directory_metas,
    write_sprite_meta,
)


DIRECTIONS = ("S", "SE", "E", "NE", "N", "NW", "W", "SW")
FRAME_SIZE = 512
ATLAS_SIZE = (2048, 1024)

SCRIPT_DIR = Path(__file__).resolve().parent
DOCS_ROOT = SCRIPT_DIR.parent.parent
REPO_ROOT = DOCS_ROOT.parents[1]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
UI_ROOT = PROJECT_ROOT / "assets" / "resources" / "ui"
SESSION_ROOT = DOCS_ROOT / "holopix_sessions" / "loadout_generated_8dir"
RAW_ROOT = SESSION_ROOT / "raw"
PREVIEW_ROOT = SESSION_ROOT / "previews"

ARMOR_SOURCE = RAW_ROOT / "armor-wheel-dart-8dir.jpg"
ARMOR_OUTPUT_ROOT = UI_ROOT / "Loadout" / "Armor" / "armor-wheel-dart"
ARMOR_CELLS = {
    "S": (0, 1),
    "SE": (0, 0),
    "E": (1, 0),
    "NE": (2, 0),
    "N": (2, 1),
    "NW": (2, 2),
    "W": (1, 2),
    "SW": (0, 2),
}
ARMOR_TARGET_CELL = 448

WEAPON_CELLS = {
    "S": (2, 1),
    "SE": (2, 2),
    "E": (1, 2),
    "NE": (0, 2),
    "N": (0, 1),
    "NW": (0, 0),
    "W": (1, 0),
    "SW": (2, 0),
}
WEAPON_SHEETS = (
    {
        "id": "weapon-cannon-rail",
        "source": RAW_ROOT / "weapon-cannon-rail-8dir.png",
        "target_cell": 468,
    },
    {
        "id": "weapon-flame-bellows",
        "source": RAW_ROOT / "weapon-flame-bellows-8dir.png",
        "target_cell": 468,
    },
    {
        "id": "weapon-cannon-test",
        "source": RAW_ROOT / "weapon-cannon-test-8dir.png",
        "target_cell": 460,
    },
    {
        "id": "weapon-laser-helix",
        "source": RAW_ROOT / "weapon-laser-helix-8dir.png",
        "target_cell": 460,
    },
    {
        "id": "weapon-autocannon-vulcan",
        "source": RAW_ROOT / "weapon-autocannon-vulcan-8dir.png",
        "target_cell": 468,
    },
    {
        "id": "weapon-missile-swarm",
        "source": RAW_ROOT / "weapon-missile-swarm-8dir.png",
        "target_cell": 464,
    },
    {
        "id": "weapon-energy-breaker",
        "source": RAW_ROOT / "weapon-energy-breaker-8dir.png",
        "target_cell": 464,
    },
)

DIRECTION_VECTORS = {
    "S": (0.0, -1.0),
    "SE": (math.sqrt(0.5), -math.sqrt(0.5)),
    "E": (1.0, 0.0),
    "NE": (math.sqrt(0.5), math.sqrt(0.5)),
    "N": (0.0, 1.0),
    "NW": (-math.sqrt(0.5), math.sqrt(0.5)),
    "W": (-1.0, 0.0),
    "SW": (-math.sqrt(0.5), -math.sqrt(0.5)),
}


def main() -> None:
    armor_manifest = build_armor()
    weapon_manifests = [
        build_weapon(sheet)
        for sheet in WEAPON_SHEETS
    ]
    manifest = {
        "source": "Holopix generated 3x3 sheets; crop and scaling only",
        "directions": list(DIRECTIONS),
        "armors": [armor_manifest],
        "weapons": weapon_manifests,
    }
    (SESSION_ROOT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("Holopix multi-direction sheets imported without rotation")


def build_armor() -> dict:
    rgb = np.asarray(Image.open(ARMOR_SOURCE).convert("RGB"))
    frames = []
    for direction in DIRECTIONS:
        row, col = ARMOR_CELLS[direction]
        cell = crop_grid_cell(rgb, row, col)
        alpha = armor_mask(cell)
        rgba = np.dstack((cell, alpha))
        frame = fit_cell(rgba, ARMOR_TARGET_CELL)
        frames.append(frame)
        write_frame(ARMOR_OUTPUT_ROOT / f"{direction.lower()}.png", frame)

    atlas = build_atlas(frames)
    atlas_path = ARMOR_OUTPUT_ROOT / "armor-wheel-dart-8dir.png"
    write_frame(atlas_path, atlas)
    write_preview(
        atlas,
        PREVIEW_ROOT / "armor-wheel-dart-8dir-preview.jpg",
    )
    return {
        "id": "armor-wheel-dart",
        "source": ARMOR_SOURCE.name,
        "frameSize": FRAME_SIZE,
        "atlas": "ui/Loadout/Armor/armor-wheel-dart/armor-wheel-dart-8dir",
        "directionFrames": {
            direction: (
                "ui/Loadout/Armor/armor-wheel-dart/"
                f"{direction.lower()}"
            )
            for direction in DIRECTIONS
        },
    }


def build_weapon(sheet: dict) -> dict:
    weapon_id = str(sheet["id"])
    source_path = Path(sheet["source"])
    target_cell = int(sheet["target_cell"])
    output_root = UI_ROOT / "Loadout" / "Weapon" / weapon_id
    source = np.asarray(Image.open(source_path).convert("RGBA"))
    frames = []
    muzzle_offsets = {}
    for direction in DIRECTIONS:
        row, col = WEAPON_CELLS[direction]
        cell = prepare_weapon_cell(crop_grid_cell(source, row, col))
        frame = fit_cell(cell, target_cell)
        frames.append(frame)
        write_frame(output_root / f"{direction.lower()}.png", frame)
        muzzle_offsets[direction] = measure_muzzle_offset(frame, direction)

    atlas = build_atlas(frames)
    atlas_path = output_root / f"{weapon_id}-8dir.png"
    write_frame(atlas_path, atlas)
    write_preview(
        atlas,
        PREVIEW_ROOT / f"{weapon_id}-8dir-preview.jpg",
    )
    write_frame(output_root / f"{weapon_id}.png", frames[0])
    return {
        "id": weapon_id,
        "source": source_path.name,
        "frameSize": FRAME_SIZE,
        "atlas": f"ui/Loadout/Weapon/{weapon_id}/{weapon_id}-8dir",
        "directionFrames": {
            direction: (
                f"ui/Loadout/Weapon/{weapon_id}/{direction.lower()}"
            )
            for direction in DIRECTIONS
        },
        "muzzleOffsets": muzzle_offsets,
    }


def crop_grid_cell(image: np.ndarray, row: int, col: int) -> np.ndarray:
    height, width = image.shape[:2]
    y0 = round(row * height / 3)
    y1 = round((row + 1) * height / 3)
    x0 = round(col * width / 3)
    x1 = round((col + 1) * width / 3)
    return image[y0:y1, x0:x1].copy()


def armor_mask(rgb: np.ndarray) -> np.ndarray:
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    height, width = bgr.shape[:2]
    mask = np.zeros((height, width), np.uint8)
    background = np.zeros((1, 65), np.float64)
    foreground = np.zeros((1, 65), np.float64)
    cv2.grabCut(
        bgr,
        mask,
        (12, 10, width - 24, height - 20),
        background,
        foreground,
        5,
        cv2.GC_INIT_WITH_RECT,
    )
    alpha = np.where(
        (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD),
        255,
        0,
    ).astype(np.uint8)
    alpha = cv2.morphologyEx(
        alpha,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)),
        iterations=2,
    )
    alpha = largest_component(alpha)
    fill_holes(alpha)
    return alpha


def prepare_weapon_cell(cell: np.ndarray) -> np.ndarray:
    alpha = cell[:, :, 3].copy()
    if alpha.min() >= 250:
        rgb = cell[:, :, :3]
        low = rgb.min(axis=2)
        chroma = rgb.max(axis=2) - low
        near_white = ((low >= 232) & (chroma <= 28)).astype(np.uint8)
        count, labels, _, _ = cv2.connectedComponentsWithStats(
            near_white,
            4,
        )
        border_labels = (
            set(labels[0, :].tolist())
            | set(labels[-1, :].tolist())
            | set(labels[:, 0].tolist())
            | set(labels[:, -1].tolist())
        )
        border_labels.discard(0)
        background = np.isin(labels, list(border_labels))
        alpha = np.where(background, 0, 255).astype(np.uint8)
        if count <= 1:
            raise ValueError("无法识别武器纯白背景")
    alpha = largest_component(alpha)
    return np.dstack((cell[:, :, :3], alpha))


def largest_component(mask: np.ndarray) -> np.ndarray:
    count, labels, stats, _ = cv2.connectedComponentsWithStats(
        (mask > 0).astype(np.uint8),
        8,
    )
    assert count > 1, "生成格内没有主体"
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return (labels == largest).astype(np.uint8) * 255


def fill_holes(mask: np.ndarray) -> None:
    height, width = mask.shape
    inverse = (mask == 0).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(inverse, 8)
    for index in range(1, count):
        x, y, w, h, _ = stats[index]
        if x > 0 and y > 0 and x + w < width and y + h < height:
            mask[labels == index] = 255


def fit_cell(rgba: np.ndarray, target_cell: int) -> Image.Image:
    resized = resize_rgba_premultiplied(
        Image.fromarray(rgba, mode="RGBA"),
        (target_cell, target_cell),
    )
    frame = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
    offset = (FRAME_SIZE - target_cell) // 2
    frame.paste(resized, (offset, offset))
    return frame


def resize_rgba_premultiplied(
    image: Image.Image,
    size: tuple[int, int],
) -> Image.Image:
    rgba = np.asarray(image, dtype=np.float32)
    alpha = rgba[:, :, 3:4] / 255.0
    premultiplied = rgba.copy()
    premultiplied[:, :, :3] *= alpha
    channels = []
    for channel in range(4):
        plane = Image.fromarray(
            np.clip(premultiplied[:, :, channel], 0, 255).astype(np.uint8)
        )
        channels.append(
            np.asarray(
                plane.resize(size, Image.Resampling.LANCZOS),
                dtype=np.float32,
            )
        )
    resized = np.stack(channels, axis=2)
    resized_alpha = resized[:, :, 3:4] / 255.0
    visible = resized_alpha[:, :, 0] > 0.001
    resized[:, :, :3][visible] /= resized_alpha[visible]
    return Image.fromarray(
        np.clip(resized, 0, 255).astype(np.uint8),
        mode="RGBA",
    )


def build_atlas(frames: list[Image.Image]) -> Image.Image:
    atlas = Image.new("RGBA", ATLAS_SIZE, (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        atlas.paste(
            frame,
            ((index % 4) * FRAME_SIZE, (index // 4) * FRAME_SIZE),
        )
    return atlas


def write_frame(path: Path, frame: Image.Image) -> None:
    ensure_directory_metas(path.parent)
    frame.save(path)
    write_sprite_meta(
        path,
        frame.width,
        frame.height,
        0.5,
        0.5,
    )


def write_preview(atlas: Image.Image, path: Path) -> None:
    preview = Image.new("RGB", ATLAS_SIZE, (16, 23, 34))
    preview.paste(atlas, (0, 0), atlas)
    preview.save(path, quality=92, subsampling=0)


def measure_muzzle_offset(
    frame: Image.Image,
    direction: str,
) -> dict[str, float]:
    rgba = np.asarray(frame.convert("RGBA"))
    ys, xs = np.nonzero(rgba[:, :, 3] > 48)
    assert len(xs) > 0, f"{direction} 炮口方向没有可测主体"
    dx, dy = DIRECTION_VECTORS[direction]
    world_x = xs - FRAME_SIZE / 2
    world_y = FRAME_SIZE / 2 - ys
    projection = world_x * dx + world_y * dy
    maximum = float(projection.max())
    tip = projection >= maximum - 3.0
    return {
        "x": round(float(world_x[tip].mean()), 2),
        "y": round(float(world_y[tip].mean()), 2),
    }


if __name__ == "__main__":
    main()
