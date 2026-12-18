#!/usr/bin/env python3
"""Build normalized loadout armor frames from Holopix's 3x3 eight-direction sheet."""

from __future__ import annotations

import argparse
import json
import uuid
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


DIRECTIONS = ("S", "SE", "E", "NE", "N", "NW", "W", "SW")
SOURCE_CELLS = {
    "S": (0, 1),
    "SE": (0, 2),
    "E": (1, 2),
    "NE": (2, 2),
    "N": (2, 1),
    "NW": (2, 0),
    "W": (1, 0),
    "SW": (0, 0),
}
SOURCE_COLUMN_CENTERS = (520, 1025, 1531)
SOURCE_ROW_CENTERS = (376, 995, 1578)
SOURCE_WINDOW_SIZE = 512
FRAME_SIZE = 512
TARGET_FOOTPRINT = 448
ATLAS_SIZE = (2048, 1024)
UUID_NAMESPACE = uuid.UUID("7712a122-d952-4c94-9d44-a5e20602f62b")

REPO_ROOT = Path(__file__).resolve().parents[4]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
DEFAULT_SOURCE = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "raw"
    / "armor-track-test-8dir-custom-sheet.png"
)
DEFAULT_OUTPUT = (
    PROJECT_ROOT
    / "assets"
    / "resources"
    / "ui"
    / "Loadout"
    / "Armor"
    / "armor-track-test"
)
PREVIEW_PATH = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "armor-track-test-8dir-preview.jpg"
)


def remove_black_background(rgb: np.ndarray) -> np.ndarray:
    """Make only background-connected near-black pixels transparent."""
    brightness = rgb.max(axis=2)
    near_black = (brightness <= 6).astype(np.uint8)
    count, labels, _, _ = cv2.connectedComponentsWithStats(near_black, 8)
    if count <= 1:
        raise ValueError("无法识别黑色背景")
    border_labels = set(labels[0, :].tolist())
    border_labels.update(labels[-1, :].tolist())
    border_labels.update(labels[:, 0].tolist())
    border_labels.update(labels[:, -1].tolist())
    border_labels.discard(0)
    background = np.isin(labels, list(border_labels))
    alpha = np.where(background, 0, 255).astype(np.uint8)

    # Remove isolated neutral specks and preserve the vehicle plus enclosed dark details.
    count, labels, stats, _ = cv2.connectedComponentsWithStats(
        (alpha > 0).astype(np.uint8),
        8,
    )
    keep = np.zeros(count, dtype=bool)
    for index in range(1, count):
        keep[index] = stats[index, cv2.CC_STAT_AREA] >= 500
    alpha[~keep[labels]] = 0
    rgba = np.dstack((rgb, alpha))
    return rgba


def crop_to_alpha(rgba: np.ndarray) -> Image.Image:
    alpha = rgba[:, :, 3]
    ys, xs = np.nonzero(alpha)
    if len(xs) == 0:
        raise ValueError("方向格内没有找到车辆像素")
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    return Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")


def resize_premultiplied(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    rgba = np.asarray(image, dtype=np.float32)
    alpha = rgba[:, :, 3:4] / 255.0
    premultiplied = rgba.copy()
    premultiplied[:, :, :3] *= alpha
    channels = []
    for channel in range(4):
        plane = Image.fromarray(
            np.clip(premultiplied[:, :, channel], 0, 255).astype(np.uint8)
        )
        channels.append(np.asarray(plane.resize(size, Image.Resampling.LANCZOS), dtype=np.float32))
    resized = np.stack(channels, axis=2)
    resized_alpha = resized[:, :, 3:4] / 255.0
    visible = resized_alpha[:, :, 0] > 0.001
    resized[:, :, :3][visible] = resized[:, :, :3][visible] / resized_alpha[visible]
    resized[:, :, :3] = np.clip(resized[:, :, :3], 0, 255)
    return Image.fromarray(np.clip(resized, 0, 255).astype(np.uint8), mode="RGBA")


def extract_sources(sheet: Image.Image) -> dict[str, Image.Image]:
    rgb = np.asarray(sheet.convert("RGB"))
    height, width = rgb.shape[:2]
    crops: dict[str, Image.Image] = {}
    for direction in DIRECTIONS:
        row, col = SOURCE_CELLS[direction]
        center_x = SOURCE_COLUMN_CENTERS[col]
        center_y = SOURCE_ROW_CENTERS[row]
        half = SOURCE_WINDOW_SIZE // 2
        left = max(0, center_x - half)
        top = max(0, center_y - half)
        right = min(width, left + SOURCE_WINDOW_SIZE)
        bottom = min(height, top + SOURCE_WINDOW_SIZE)
        cell = rgb[top:bottom, left:right]
        crops[direction] = crop_to_alpha(remove_black_background(cell))
    return crops


def build_frames(
    crops: dict[str, Image.Image],
) -> tuple[dict[str, Image.Image], Image.Image]:
    largest_edge = max(max(image.width, image.height) for image in crops.values())
    scale = TARGET_FOOTPRINT / largest_edge
    frames: dict[str, Image.Image] = {}
    for direction in DIRECTIONS:
        source = crops[direction]
        size = (
            max(1, round(source.width * scale)),
            max(1, round(source.height * scale)),
        )
        resized = resize_premultiplied(source, size)
        frame = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
        left = (FRAME_SIZE - resized.width) // 2
        top = (FRAME_SIZE - resized.height) // 2
        frame.alpha_composite(resized, (left, top))
        frames[direction] = frame
    atlas = Image.new("RGBA", ATLAS_SIZE, (0, 0, 0, 0))
    for index, direction in enumerate(DIRECTIONS):
        col = index % 4
        row = index // 4
        atlas.alpha_composite(
            frames[direction],
            (col * FRAME_SIZE, row * FRAME_SIZE),
        )
    return frames, atlas


def build_preview(atlas: Image.Image) -> Image.Image:
    preview = Image.new("RGB", ATLAS_SIZE, (16, 23, 34))
    preview.paste(atlas, (0, 0), atlas)
    return preview


def write_frame_meta(path: Path, width: int, height: int) -> None:
    relative = path.relative_to(PROJECT_ROOT).as_posix()
    image_uuid = str(uuid.uuid5(UUID_NAMESPACE, relative))
    meta = {
        "ver": "1.0.27",
        "importer": "image",
        "imported": True,
        "uuid": image_uuid,
        "files": [".json", ".png"],
        "subMetas": {
            "6c48a": {
                "importer": "texture",
                "uuid": f"{image_uuid}@6c48a",
                "displayName": path.stem,
                "id": "6c48a",
                "name": "texture",
                "userData": {
                    "wrapModeS": "clamp-to-edge",
                    "wrapModeT": "clamp-to-edge",
                    "imageUuidOrDatabaseUri": image_uuid,
                    "isUuid": True,
                    "visible": False,
                    "minfilter": "linear",
                    "magfilter": "linear",
                    "mipfilter": "none",
                    "anisotropy": 0,
                },
                "ver": "1.0.22",
                "imported": True,
                "files": [".json"],
                "subMetas": {},
            },
            "f9941": {
                "importer": "sprite-frame",
                "uuid": f"{image_uuid}@f9941",
                "displayName": path.stem,
                "id": "f9941",
                "name": "spriteFrame",
                "userData": {
                    "trimThreshold": 1,
                    "rotated": False,
                    "offsetX": 0,
                    "offsetY": 0,
                    "trimX": 0,
                    "trimY": 0,
                    "width": width,
                    "height": height,
                    "rawWidth": width,
                    "rawHeight": height,
                    "borderTop": 0,
                    "borderBottom": 0,
                    "borderLeft": 0,
                    "borderRight": 0,
                    "packable": True,
                    "pixelsToUnit": 100,
                    "pivotX": 0.5,
                    "pivotY": 0.5,
                    "meshType": 0,
                    "vertices": {
                        "rawPosition": [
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
                        "indexes": [0, 1, 2, 2, 1, 3],
                        "uv": [0, height, width, height, 0, 0, width, 0],
                        "nuv": [0, 0, 1, 0, 0, 1, 1, 1],
                        "minPos": [-width / 2, -height / 2, 0],
                        "maxPos": [width / 2, height / 2, 0],
                    },
                    "isUuid": True,
                    "imageUuidOrDatabaseUri": f"{image_uuid}@6c48a",
                    "atlasUuid": "",
                    "trimType": "custom",
                },
                "ver": "1.0.12",
                "imported": True,
                "files": [".json"],
                "subMetas": {},
            },
        },
        "userData": {
            "type": "sprite-frame",
            "fixAlphaTransparencyArtifacts": False,
            "hasAlpha": True,
            "redirect": f"{image_uuid}@6c48a",
        },
    }
    path.with_name(path.name + ".meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def write_directory_meta(path: Path) -> None:
    relative = path.relative_to(PROJECT_ROOT).as_posix()
    meta = {
        "ver": "1.2.0",
        "importer": "directory",
        "imported": True,
        "uuid": str(uuid.uuid5(UUID_NAMESPACE, f"directory:{relative}")),
        "files": [],
        "subMetas": {},
        "userData": {},
    }
    path.with_name(path.name + ".meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    sheet = Image.open(args.source).convert("RGB")
    if sheet.size != (2048, 2048):
        raise ValueError(f"八方向源图必须为 2048×2048，实际 {sheet.size}")

    crops = extract_sources(sheet)
    frames, atlas = build_frames(crops)
    args.output.mkdir(parents=True, exist_ok=True)
    directory = args.output
    ui_root = PROJECT_ROOT / "assets" / "resources" / "ui"
    while directory != ui_root:
        write_directory_meta(directory)
        directory = directory.parent
    for direction in DIRECTIONS:
        path = args.output / f"{direction.lower()}.png"
        frames[direction].save(path)
        write_frame_meta(path, FRAME_SIZE, FRAME_SIZE)

    atlas_path = args.output / "armor-track-test-8dir.png"
    atlas.save(atlas_path)
    write_frame_meta(atlas_path, ATLAS_SIZE[0], ATLAS_SIZE[1])
    build_preview(atlas).save(PREVIEW_PATH, quality=92)

    print(
        f"已生成 {len(frames)} 个方向帧与 "
        f"{ATLAS_SIZE[0]}×{ATLAS_SIZE[1]} 图集：{args.output}"
    )


if __name__ == "__main__":
    main()
