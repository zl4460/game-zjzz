#!/usr/bin/env python3
"""Build the canonical south-facing rotating weapon sprite from a Holo A3 render."""

from __future__ import annotations

import argparse
import json
import uuid
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


FRAME_SIZE = 512
TARGET_LONG_EDGE = 448
UUID_NAMESPACE = uuid.UUID("7712a122-d952-4c94-9d44-a5e20602f62b")
ROTATE_DEGREES = -138.62
BACKGROUND_COLOR = (105, 107, 108)

# Coordinates measured on the rotated 2168×2168 source canvas.
BASE_PIVOT_SOURCE = (1047.0, 873.0)
MUZZLE_SOURCE = (1052.67, 1848.89)

REPO_ROOT = Path(__file__).resolve().parents[4]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
DEFAULT_SOURCE = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "raw"
    / "weapon-cannon-test-holoa3-oblique.jpg"
)
DEFAULT_OUTPUT = (
    PROJECT_ROOT
    / "assets"
    / "resources"
    / "ui"
    / "Loadout"
    / "Weapon"
    / "weapon-cannon-test"
    / "weapon-cannon-test.png"
)
RAW_ROTATED_PATH = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "raw"
    / "weapon-cannon-test-holoa3-south.jpg"
)
PREVIEW_PATH = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "weapon-cannon-test-pivot-preview.jpg"
)


def build_alpha(image: Image.Image) -> np.ndarray:
    rgb = np.asarray(image.convert("RGB"))
    max_channel = rgb.max(axis=2).astype(np.int16)
    min_channel = rgb.min(axis=2).astype(np.int16)
    chroma = max_channel - min_channel
    seed = (chroma > 10).astype(np.uint8) * 255
    connected = cv2.morphologyEx(
        seed,
        cv2.MORPH_CLOSE,
        np.ones((15, 15), np.uint8),
    )
    contours, _ = cv2.findContours(
        connected,
        cv2.RETR_EXTERNAL,
        cv2.CHAIN_APPROX_SIMPLE,
    )
    if not contours:
        raise ValueError("重炮图中没有识别出主体")
    largest = max(contours, key=cv2.contourArea)
    alpha = np.zeros(chroma.shape, dtype=np.uint8)
    cv2.drawContours(alpha, [largest], -1, 255, -1)
    return alpha


def resize_premultiplied(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    rgba = np.asarray(image, dtype=np.float32)
    alpha = rgba[:, :, 3:4] / 255.0
    premultiplied = rgba.copy()
    premultiplied[:, :, :3] *= alpha
    resized_channels = []
    for channel in range(4):
        plane = Image.fromarray(
            np.clip(premultiplied[:, :, channel], 0, 255).astype(np.uint8)
        )
        resized_channels.append(
            np.asarray(
                plane.resize(size, Image.Resampling.LANCZOS),
                dtype=np.float32,
            )
        )
    resized = np.stack(resized_channels, axis=2)
    resized_alpha = resized[:, :, 3:4] / 255.0
    visible = resized_alpha[:, :, 0] > 0.001
    resized[:, :, :3][visible] = (
        resized[:, :, :3][visible] / resized_alpha[visible]
    )
    resized[:, :, :3] = np.clip(resized[:, :, :3], 0, 255)
    return Image.fromarray(
        np.clip(resized, 0, 255).astype(np.uint8),
        mode="RGBA",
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


def write_sprite_meta(
    path: Path,
    width: int,
    height: int,
    pivot_x: float,
    pivot_y: float,
) -> None:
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
                    "pivotX": round(pivot_x, 6),
                    "pivotY": round(pivot_y, 6),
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


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--rotation",
        type=float,
        default=ROTATE_DEGREES,
        help="Pillow CCW rotation applied before normalization.",
    )
    args = parser.parse_args()

    source = Image.open(args.source).convert("RGB")
    rotated = source.rotate(
        args.rotation,
        resample=Image.Resampling.BICUBIC,
        expand=True,
        fillcolor=BACKGROUND_COLOR,
    )
    rotated.save(RAW_ROTATED_PATH, quality=94, subsampling=0)
    alpha = build_alpha(rotated)
    ys, xs = np.nonzero(alpha)
    x0, y0 = int(xs.min()), int(ys.min())
    x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
    bbox_width = x1 - x0
    bbox_height = y1 - y0
    scale = TARGET_LONG_EDGE / max(bbox_width, bbox_height)
    target_width = max(1, round(bbox_width * scale))
    target_height = max(1, round(bbox_height * scale))

    rgb = np.asarray(rotated)
    rgba = np.dstack((rgb, alpha))
    crop = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")
    resized = resize_premultiplied(crop, (target_width, target_height))
    frame = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
    offset_x = (FRAME_SIZE - target_width) // 2
    offset_y = (FRAME_SIZE - target_height) // 2
    frame.alpha_composite(resized, (offset_x, offset_y))

    pivot_x_px = offset_x + (BASE_PIVOT_SOURCE[0] - x0) * scale
    pivot_y_px = offset_y + (BASE_PIVOT_SOURCE[1] - y0) * scale
    muzzle_x_px = offset_x + (MUZZLE_SOURCE[0] - x0) * scale
    muzzle_y_px = offset_y + (MUZZLE_SOURCE[1] - y0) * scale
    pivot_x_normalized = pivot_x_px / FRAME_SIZE
    pivot_y_cocos = 1 - pivot_y_px / FRAME_SIZE
    muzzle_offset = (
        round(muzzle_x_px - pivot_x_px, 2),
        round(-(muzzle_y_px - pivot_y_px), 2),
    )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    directory = args.output.parent
    ui_root = PROJECT_ROOT / "assets" / "resources" / "ui"
    while directory != ui_root:
        write_directory_meta(directory)
        directory = directory.parent
    frame.save(args.output)
    write_sprite_meta(
        args.output,
        FRAME_SIZE,
        FRAME_SIZE,
        pivot_x_normalized,
        pivot_y_cocos,
    )

    preview = Image.new("RGB", (FRAME_SIZE, FRAME_SIZE), (16, 23, 34))
    preview.paste(frame, (0, 0), frame)
    draw = ImageDraw.Draw(preview)
    draw.line(
        (pivot_x_px, pivot_y_px, muzzle_x_px, muzzle_y_px),
        fill=(255, 198, 86),
        width=2,
    )
    radius = 5
    draw.ellipse(
        (
            pivot_x_px - radius,
            pivot_y_px - radius,
            pivot_x_px + radius,
            pivot_y_px + radius,
        ),
        fill=(255, 198, 86),
    )
    preview.save(PREVIEW_PATH, quality=94, subsampling=0)

    metadata = {
        "frameSize": [FRAME_SIZE, FRAME_SIZE],
        "pivot": {
            "x": round(pivot_x_normalized, 6),
            "y": round(pivot_y_cocos, 6),
            "coordinateSystem": "cocos-bottom-left",
        },
        "muzzleOffset": {
            "x": muzzle_offset[0],
            "y": muzzle_offset[1],
            "units": "source-pixels-y-up",
        },
    }
    print(json.dumps(metadata, ensure_ascii=False))


if __name__ == "__main__":
    main()
