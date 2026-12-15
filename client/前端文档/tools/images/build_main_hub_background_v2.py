#!/usr/bin/env python3
"""Build the clean main-hub command-room background from Holopix output."""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps


CLIENT_ROOT = Path(__file__).resolve().parents[3]
SOURCE_ROOT = CLIENT_ROOT / "前端文档/holopix_sessions"
OUTPUT_ROOT = SOURCE_ROOT / "main_hub_v2"
ROOM_RAW = OUTPUT_ROOT / "command_room_clean_shell_raw.jpg"
TACTICAL_MAP = SOURCE_ROOT / "p0_highway_checkpoint_flat2d_v2.png"
CLEAN_PNG = OUTPUT_ROOT / "main_hub_background_clean.png"
CLEAN_JPG = OUTPUT_ROOT / "main_hub_background_clean.jpg"
RUNTIME_JPG = CLIENT_ROOT / "Zjzz/assets/resources/ui/MainUI/main_hub_background_v2.jpg"

WIDTH = 1344
HEIGHT = 768

# Tabletop interior in the 1344x768 command-room image.
TABLE_QUAD = np.float32([
    [238, 438],
    [1028, 416],
    [1164, 615],
    [142, 620],
])


def grade_tactical_map(source: Image.Image) -> Image.Image:
    image = ImageOps.fit(
        source.convert("RGB"),
        (WIDTH, HEIGHT),
        method=Image.Resampling.LANCZOS,
        centering=(0.5, 0.52),
    )
    image = ImageEnhance.Color(image).enhance(0.56)
    image = ImageEnhance.Brightness(image).enhance(0.86)
    image = ImageEnhance.Contrast(image).enhance(1.08)
    image = image.filter(ImageFilter.GaussianBlur(0.65))

    blue_tone = Image.new("RGB", image.size, (12, 34, 54))
    image = Image.blend(image, blue_tone, 0.10)

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for x in range(0, WIDTH, 96):
        draw.line((x, 0, x, HEIGHT), fill=(83, 198, 230, 28), width=2)
    for y in range(0, HEIGHT, 96):
        draw.line((0, y, WIDTH, y), fill=(83, 198, 230, 28), width=2)
    for radius in (170, 310, 450):
        draw.ellipse(
            (
                WIDTH / 2 - radius,
                HEIGHT / 2 - radius,
                WIDTH / 2 + radius,
                HEIGHT / 2 + radius,
            ),
            outline=(255, 177, 97, 18),
            width=2,
        )
    return Image.alpha_composite(image.convert("RGBA"), overlay).convert("RGB")


def warp_tactical_map(tactical: Image.Image) -> tuple[np.ndarray, np.ndarray]:
    src = np.float32([
        [0, 0],
        [WIDTH, 0],
        [WIDTH, HEIGHT],
        [0, HEIGHT],
    ])
    matrix = cv2.getPerspectiveTransform(src, TABLE_QUAD)
    image = cv2.warpPerspective(
        np.asarray(tactical),
        matrix,
        (WIDTH, HEIGHT),
        flags=cv2.INTER_CUBIC,
    )
    mask = np.zeros((HEIGHT, WIDTH), dtype=np.uint8)
    cv2.fillConvexPoly(mask, TABLE_QUAD.astype(np.int32), 255)
    return image, mask


def blend_tabletop(room: Image.Image, tactical: Image.Image) -> Image.Image:
    warped, mask = warp_tactical_map(tactical)
    base = np.asarray(room.convert("RGB"), dtype=np.float32)
    mapped = warped.astype(np.float32)

    distance = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    edge_shade = np.clip(distance / 52.0, 0.68, 1.0)[..., None]
    mapped = mapped * edge_shade

    glass = np.full_like(mapped, (7, 21, 35), dtype=np.float32)
    mapped = mapped * 0.94 + glass * 0.06

    soft_mask = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (13, 13), 0)
    alpha = soft_mask[..., None]
    result = base * (1.0 - alpha) + mapped * alpha
    return Image.fromarray(np.clip(result, 0, 255).astype(np.uint8), "RGB")


def dim_right_console(image: Image.Image) -> Image.Image:
    result = image.copy()
    box = (1080, 76, WIDTH, 500)
    region = result.crop(box)
    blurred = region.filter(ImageFilter.GaussianBlur(18))
    dimmed = ImageEnhance.Brightness(blurred).enhance(0.38)
    dimmed = ImageEnhance.Color(dimmed).enhance(0.45)

    mask = Image.new("L", region.size, 0)
    pixels = mask.load()
    width, height = region.size
    for y in range(height):
        for x in range(width):
            horizontal = min(1.0, x / 44.0)
            vertical = min(1.0, y / 32.0, (height - 1 - y) / 32.0)
            pixels[x, y] = int(255 * horizontal * vertical)
    result.paste(dimmed, box, mask)
    return result


def main() -> None:
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
    room = Image.open(ROOM_RAW).convert("RGB").resize(
        (WIDTH, HEIGHT),
        Image.Resampling.LANCZOS,
    )
    tactical = grade_tactical_map(Image.open(TACTICAL_MAP))
    clean = blend_tabletop(room, tactical)
    clean = dim_right_console(clean)

    clean.save(CLEAN_PNG, optimize=True)
    clean.save(CLEAN_JPG, quality=92, optimize=True)
    RUNTIME_JPG.parent.mkdir(parents=True, exist_ok=True)
    clean.save(RUNTIME_JPG, quality=90, optimize=True)

    print(f"clean background: {CLEAN_PNG}")
    print(f"runtime background: {RUNTIME_JPG}")


if __name__ == "__main__":
    main()
