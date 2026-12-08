#!/usr/bin/env python3
"""Prepare 512px runtime canvases for the player/enemy commander parts."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image


SCRIPT_PATH = Path(__file__).resolve()
DOC_ROOT = SCRIPT_PATH.parents[2]
CLIENT_ROOT = SCRIPT_PATH.parents[3]
SOURCE_ROOT = DOC_ROOT / "holopix_sessions/main_mech_parts"
ASSET_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/hero"
CONFIG_PATH = ASSET_ROOT / "hero_animations.json"
CANVAS_SIZE = 512
TRIM_MARGIN = 2

PARTS = (
    ("lower", "aligned_lower.png"),
    ("upper", "aligned_upper.png"),
    ("core", "aligned_core.png"),
    ("primary", "aligned_primary.png"),
    ("secondary", "aligned_secondary.png"),
    ("aux", "aligned_auxiliary.png"),
)


def fit_canvas(source: Image.Image) -> Image.Image:
    image = source.convert("RGBA")
    max_size = CANVAS_SIZE - TRIM_MARGIN * 2
    scale = min(max_size / image.width, max_size / image.height)
    resized = image.resize(
        (
            max(1, round(image.width * scale)),
            max(1, round(image.height * scale)),
        ),
        Image.Resampling.LANCZOS,
    )
    output = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
    output.alpha_composite(
        resized,
        (
            (CANVAS_SIZE - resized.width) // 2,
            (CANVAS_SIZE - resized.height) // 2,
        ),
    )
    return output


def enemy_variant(image: Image.Image) -> Image.Image:
    output = image.copy()
    pixels = output.load()
    for y in range(output.height):
        for x in range(output.width):
            red, green, blue, alpha = pixels[x, y]
            if alpha and blue > red + 10 and blue > green + 4:
                pixels[x, y] = (blue, round(green * 0.72), red, alpha)
    return output


def trim(image: Image.Image) -> tuple[Image.Image, tuple[int, int, int, int]]:
    bounds = image.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError("主机甲拆件没有可见像素")
    left, top, right, bottom = bounds
    rect = (
        max(0, left - TRIM_MARGIN),
        max(0, top - TRIM_MARGIN),
        min(CANVAS_SIZE, right + TRIM_MARGIN),
        min(CANVAS_SIZE, bottom + TRIM_MARGIN),
    )
    return image.crop(rect), rect


def update_meta(name: str, rect: tuple[int, int, int, int]) -> dict:
    path = ASSET_ROOT / f"{name}.png.meta"
    meta = json.loads(path.read_text(encoding="utf-8"))
    left, top, right, bottom = rect
    width = right - left
    height = bottom - top
    data = meta["subMetas"]["f9941"]["userData"]
    data.update({
        "width": width,
        "height": height,
        "rawWidth": CANVAS_SIZE,
        "rawHeight": CANVAS_SIZE,
        "offsetX": left + width / 2 - CANVAS_SIZE / 2,
        "offsetY": (CANVAS_SIZE - height) / 2 - top,
    })
    vertices = data["vertices"]
    vertices["rawPosition"] = [
        -width / 2, -height / 2, 0,
        width / 2, -height / 2, 0,
        -width / 2, height / 2, 0,
        width / 2, height / 2, 0,
    ]
    vertices["uv"] = [0, height, width, height, 0, 0, width, 0]
    vertices["minPos"] = [-width / 2, -height / 2, 0]
    vertices["maxPos"] = [width / 2, height / 2, 0]
    path.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return {
        "width": width,
        "height": height,
        "sourceWidth": CANVAS_SIZE,
        "sourceHeight": CANVAS_SIZE,
        "offsetX": data["offsetX"],
        "offsetY": data["offsetY"],
    }


def write_image(image: Image.Image, name: str) -> dict:
    cropped, rect = trim(image)
    cropped.save(ASSET_ROOT / f"{name}.png", optimize=True)
    return update_meta(name, rect)


def main() -> None:
    config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    for part, source_name in PARTS:
        source = fit_canvas(Image.open(SOURCE_ROOT / source_name))
        for faction, image in (
            ("enemy0", source),
            ("enemy1", enemy_variant(source)),
        ):
            key = f"xiongying_{faction}_{part}_0"
            config["animations"][key]["textures"]["0"] = write_image(image, key)
    CONFIG_PATH.write_text(
        json.dumps(config, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"主机甲六模块已升级为 {CANVAS_SIZE} 画布：{ASSET_ROOT}")


if __name__ == "__main__":
    main()
