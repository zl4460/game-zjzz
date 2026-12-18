#!/usr/bin/env python3
"""Extract and normalize the rate and penetration chip icons from Holopix."""

from __future__ import annotations

import json
import uuid
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


FRAME_SIZE = 256
TARGET_LONG_EDGE = 232
UUID_NAMESPACE = uuid.UUID("7712a122-d952-4c94-9d44-a5e20602f62b")

REPO_ROOT = Path(__file__).resolve().parents[4]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
RAW_ROOT = (
    REPO_ROOT
    / "client"
    / "前端文档"
    / "holopix_sessions"
    / "loadout_vertical_slice"
    / "chips"
)
SOURCE = RAW_ROOT / "raw-chip-rate-penetration.jpg"
OUTPUT_ROOT = PROJECT_ROOT / "assets" / "resources" / "ui" / "ItemIcons"
PREVIEW = RAW_ROOT / "loadout-chip-icons-preview.jpg"

ITEMS = (
    ("chip-rate", (45, 300, 550, 680)),
    ("chip-penetration", (750, 295, 525, 680)),
)


def extract_alpha(crop_bgr: np.ndarray) -> np.ndarray:
    height, width = crop_bgr.shape[:2]
    mask = np.full((height, width), cv2.GC_BGD, dtype=np.uint8)
    mask[12:height - 12, 12:width - 12] = cv2.GC_PR_FGD
    mask[
        int(height * 0.20):int(height * 0.78),
        int(width * 0.20):int(width * 0.80),
    ] = cv2.GC_FGD
    background = np.zeros((1, 65), dtype=np.float64)
    foreground = np.zeros((1, 65), dtype=np.float64)
    cv2.grabCut(
        crop_bgr,
        mask,
        (8, 8, width - 16, height - 16),
        background,
        foreground,
        8,
        cv2.GC_INIT_WITH_MASK,
    )
    binary = (
        (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    ).astype(np.uint8)

    count, labels, stats, _ = cv2.connectedComponentsWithStats(binary, 8)
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    binary = (labels == largest).astype(np.uint8)

    # Fill enclosed dark details but keep any disconnected outer reflection removed.
    inverse = (binary == 0).astype(np.uint8)
    count, labels, _, _ = cv2.connectedComponentsWithStats(inverse, 8)
    border_labels = set(labels[0, :].tolist())
    border_labels.update(labels[-1, :].tolist())
    border_labels.update(labels[:, 0].tolist())
    border_labels.update(labels[:, -1].tolist())
    border_labels.discard(0)
    enclosed = ~np.isin(labels, list(border_labels))
    binary[enclosed] = 1
    return binary * 255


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
        channels.append(
            np.asarray(plane.resize(size, Image.Resampling.LANCZOS), dtype=np.float32)
        )
    resized = np.stack(channels, axis=2)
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


def write_meta(path: Path) -> None:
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
                    "width": FRAME_SIZE,
                    "height": FRAME_SIZE,
                    "rawWidth": FRAME_SIZE,
                    "rawHeight": FRAME_SIZE,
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
                            -FRAME_SIZE / 2,
                            -FRAME_SIZE / 2,
                            0,
                            FRAME_SIZE / 2,
                            -FRAME_SIZE / 2,
                            0,
                            -FRAME_SIZE / 2,
                            FRAME_SIZE / 2,
                            0,
                            FRAME_SIZE / 2,
                            FRAME_SIZE / 2,
                            0,
                        ],
                        "indexes": [0, 1, 2, 2, 1, 3],
                        "uv": [0, FRAME_SIZE, FRAME_SIZE, FRAME_SIZE, 0, 0, FRAME_SIZE, 0],
                        "nuv": [0, 0, 1, 0, 0, 1, 1, 1],
                        "minPos": [-FRAME_SIZE / 2, -FRAME_SIZE / 2, 0],
                        "maxPos": [FRAME_SIZE / 2, FRAME_SIZE / 2, 0],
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
    sheet = cv2.imread(str(SOURCE))
    if sheet is None:
        raise RuntimeError(f"无法读取芯片图标源图：{SOURCE}")
    frames: list[Image.Image] = []
    for name, (x, y, width, height) in ITEMS:
        crop_bgr = sheet[y:y + height, x:x + width]
        alpha = extract_alpha(crop_bgr)
        rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
        ys, xs = np.nonzero(alpha)
        left, top = int(xs.min()), int(ys.min())
        right, bottom = int(xs.max()) + 1, int(ys.max()) + 1
        rgba = np.dstack((rgb, alpha))
        crop = Image.fromarray(rgba[top:bottom, left:right], mode="RGBA")
        scale = TARGET_LONG_EDGE / max(crop.width, crop.height)
        size = (
            max(1, round(crop.width * scale)),
            max(1, round(crop.height * scale)),
        )
        resized = resize_premultiplied(crop, size)
        frame = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
        frame.alpha_composite(
            resized,
            (
                (FRAME_SIZE - resized.width) // 2,
                (FRAME_SIZE - resized.height) // 2,
            ),
        )
        output = OUTPUT_ROOT / f"{name}.png"
        frame.save(output)
        write_meta(output)
        frames.append(frame)
        print(f"{name}: {resized.width}×{resized.height}")

    preview = Image.new("RGB", (FRAME_SIZE * 2, FRAME_SIZE), (22, 28, 38))
    preview.paste(frames[0], (0, 0), frames[0])
    preview.paste(frames[1], (FRAME_SIZE, 0), frames[1])
    preview.save(PREVIEW, quality=94, subsampling=0)


if __name__ == "__main__":
    main()
