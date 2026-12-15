#!/usr/bin/env python3
"""Crop main-hub components from the Holopix UI kit and compose a layout proof."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


CLIENT_ROOT = Path(__file__).resolve().parents[3]
SOURCE_ROOT = CLIENT_ROOT / "前端文档/holopix_sessions"
WORK_ROOT = SOURCE_ROOT / "main_hub_v2"
COMPONENT_ROOT = WORK_ROOT / "components"
UI_KIT = WORK_ROOT / "ui_kit_raw.jpg"
BACKGROUND = WORK_ROOT / "main_hub_background_clean.png"
MAP_THUMB = SOURCE_ROOT / "p0_highway_checkpoint_flat2d_v2.png"
PREVIEW = WORK_ROOT / "main_hub_layout_preview.jpg"

FONT_PATH = "/System/Library/Fonts/PingFang.ttc"

CROPS = {
    "panel_structured.png": (500, 46, 902, 444),
    "panel_mission.png": (936, 38, 1308, 444),
    "button_primary.png": (46, 475, 262, 531),
    "button_primary_pressed.png": (46, 548, 263, 608),
    "button_selected.png": (280, 475, 497, 531),
    "button_disabled.png": (514, 475, 730, 532),
    "button_secondary.png": (514, 547, 730, 608),
    "resource_bar_orange.png": (772, 474, 1068, 532),
    "resource_bar_cyan.png": (1068, 474, 1302, 532),
    "progress_bar.png": (188, 632, 727, 664),
    "icon_supply.png": (773, 544, 855, 616),
    "icon_repair.png": (872, 545, 950, 616),
    "icon_upgrade.png": (975, 545, 1058, 616),
    "icon_badge.png": (1085, 544, 1164, 616),
    "icon_lock.png": (1190, 544, 1278, 616),
    "icon_close.png": (1085, 650, 1164, 727),
    "icon_settings.png": (1190, 649, 1278, 727),
}

NODE_CROPS = {
    "node_selected.png": (758, 629, 831, 692),
    "node_completed.png": (850, 632, 910, 688),
    "node_locked.png": (758, 687, 829, 735),
    "route_segment.png": (824, 631, 1046, 724),
}


def key_dark_background(image: Image.Image) -> Image.Image:
    rgba = image.convert("RGBA")
    data = np.asarray(rgba, dtype=np.float32)
    rgb = data[:, :, :3]
    background = np.array([7.0, 15.0, 27.0], dtype=np.float32)
    distance = np.linalg.norm(rgb - background, axis=2)
    alpha = np.clip((distance - 15.0) / 72.0, 0.0, 1.0)
    data[:, :, 3] = alpha * 255.0
    return Image.fromarray(data.astype(np.uint8), "RGBA")


def crop_components() -> dict[str, Image.Image]:
    COMPONENT_ROOT.mkdir(parents=True, exist_ok=True)
    kit = Image.open(UI_KIT).convert("RGBA")
    result: dict[str, Image.Image] = {}
    for name, box in CROPS.items():
        crop = kit.crop(box)
        crop.save(COMPONENT_ROOT / name)
        result[name.removesuffix(".png")] = crop
    for name, box in NODE_CROPS.items():
        crop = key_dark_background(kit.crop(box))
        crop.save(COMPONENT_ROOT / name)
        result[name.removesuffix(".png")] = crop
    return result


def fit(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return image.resize(size, Image.Resampling.LANCZOS)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def draw_text(
    draw: ImageDraw.ImageDraw,
    position: tuple[int, int],
    text: str,
    size: int,
    fill: tuple[int, int, int, int],
    anchor: str = "la",
    stroke: int = 2,
) -> None:
    draw.text(
        position,
        text,
        font=font(size),
        fill=fill,
        anchor=anchor,
        stroke_width=stroke,
        stroke_fill=(4, 10, 18, 230),
    )


def compose_preview(assets: dict[str, Image.Image]) -> Image.Image:
    canvas = Image.open(BACKGROUND).convert("RGBA")
    draw = ImageDraw.Draw(canvas, "RGBA")

    # Top command header.
    draw.rounded_rectangle(
        (20, 16, 1324, 86),
        radius=10,
        fill=(6, 16, 28, 224),
        outline=(46, 159, 196, 220),
        width=2,
    )
    draw_text(draw, (42, 30), "装甲战争", 34, (236, 244, 250, 255))
    draw_text(draw, (236, 39), "主城 / 作战指挥中心", 18, (124, 211, 236, 255), stroke=1)
    for x, label, value, color in (
        (530, "指挥等级", "Lv.01", (100, 222, 255, 255)),
        (722, "主进度", "0%", (100, 222, 255, 255)),
        (890, "金属", "1,240", (255, 191, 96, 255)),
        (1030, "晶体", "36", (100, 222, 255, 255)),
        (1160, "完整度", "100%", (131, 238, 174, 255)),
    ):
        draw_text(draw, (x, 28), label, 13, (164, 186, 202, 255), stroke=1)
        draw_text(draw, (x, 48), value, 20, color, stroke=1)

    # Left navigation.
    nav_items = (
        ("主城战役", True),
        ("机库", False),
        ("探索", False),
        ("竞技", False),
    )
    nav_y = 154
    for index, (label, selected) in enumerate(nav_items):
        if selected:
            sprite = fit(assets["button_selected"], (188, 58))
        elif index == 3:
            sprite = fit(assets["button_disabled"], (188, 58))
        else:
            sprite = fit(assets["button_secondary"], (188, 58))
        canvas.alpha_composite(sprite, (24, nav_y + index * 74))
        draw_text(
            draw,
            (118, nav_y + index * 74 + 29),
            label,
            20,
            (242, 249, 252, 255) if selected else (170, 192, 208, 255),
            anchor="mm",
            stroke=1,
        )

    # Strategic tabletop nodes and route.
    route = fit(assets["route_segment"], (330, 148)).rotate(-6, expand=True)
    canvas.alpha_composite(route, (404, 500))
    for asset_name, position, size in (
        ("node_selected", (420, 538), (70, 70)),
        ("node_completed", (654, 507), (62, 62)),
        ("node_locked", (808, 558), (70, 70)),
    ):
        canvas.alpha_composite(fit(assets[asset_name], size), position)

    # Right mission panel.
    panel = fit(assets["panel_mission"], (244, 466))
    canvas.alpha_composite(panel, (1078, 106))
    draw_text(draw, (1100, 118), "当前任务", 20, (130, 220, 244, 255), stroke=1)
    draw_text(draw, (1300, 120), "×", 22, (125, 212, 238, 255), anchor="ra", stroke=1)

    thumb = Image.open(MAP_THUMB).convert("RGB")
    thumb = thumb.resize((200, 108), Image.Resampling.LANCZOS).convert("RGBA")
    canvas.alpha_composite(thumb, (1100, 156))
    draw.rectangle((1099, 155, 1300, 265), outline=(57, 183, 220, 230), width=2)
    draw_text(draw, (1100, 278), "1-1 公路检查站", 21, (239, 245, 250, 255), stroke=1)
    draw_text(draw, (1100, 312), "目标", 13, (109, 170, 192, 255), stroke=1)
    draw_text(draw, (1100, 334), "消灭检查站驻军", 17, (205, 222, 234, 255), stroke=1)
    draw_text(draw, (1100, 370), "可选目标", 13, (109, 170, 192, 255), stroke=1)
    draw_text(draw, (1100, 392), "清理侧翼巡逻队", 16, (176, 198, 213, 255), stroke=1)
    bar = fit(assets["progress_bar"], (198, 24))
    canvas.alpha_composite(bar, (1100, 438))
    draw_text(draw, (1100, 474), "首次通关奖励", 13, (109, 170, 192, 255), stroke=1)
    draw_text(draw, (1100, 496), "金属 +80   晶体 +2", 16, (255, 191, 96, 255), stroke=1)

    # Bottom action buttons.
    for asset_name, x, label in (
        ("icon_supply", 836, "补给"),
        ("icon_repair", 910, "维修"),
        ("icon_upgrade", 984, "升级"),
    ):
        canvas.alpha_composite(fit(assets[asset_name], (58, 58)), (x, 666))
        draw_text(draw, (x + 29, 732), label, 13, (179, 207, 222, 255), anchor="mm", stroke=1)

    primary = fit(assets["button_primary"], (220, 64))
    canvas.alpha_composite(primary, (1088, 682))
    draw_text(draw, (1198, 714), "出击", 26, (31, 24, 16, 255), anchor="mm", stroke=0)

    return canvas.convert("RGB")


def main() -> None:
    assets = crop_components()
    preview = compose_preview(assets)
    preview.save(PREVIEW, quality=92, optimize=True)
    print(f"components: {COMPONENT_ROOT}")
    print(f"preview: {PREVIEW}")


if __name__ == "__main__":
    main()
