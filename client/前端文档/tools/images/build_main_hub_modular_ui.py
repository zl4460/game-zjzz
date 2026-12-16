#!/usr/bin/env python3
"""Build modular main-hub UI assets with compact, 1:1 nine-slice edges."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


CLIENT_ROOT = Path(__file__).resolve().parents[3]
SOURCE_ROOT = CLIENT_ROOT / "前端文档/holopix_sessions"
WORK_ROOT = SOURCE_ROOT / "main_hub_v2"
OUTPUT_ROOT = WORK_ROOT / "components_modular"
RAW_KIT = WORK_ROOT / "ui_kit_raw.jpg"
BACKGROUND = WORK_ROOT / "main_hub_background_clean.png"
MAP_THUMB = SOURCE_ROOT / "p0_highway_checkpoint_flat2d_v2.png"
LAYOUT_PREVIEW = WORK_ROOT / "main_hub_layout_preview_v3.jpg"
CONTACT_SHEET = WORK_ROOT / "modular_components_preview.png"

FONT_PATH = "/System/Library/Fonts/PingFang.ttc"

NAVY_BG = (8, 20, 34, 255)
NAVY_DARK = (5, 13, 23, 255)
PANEL_BG = (17, 39, 58, 255)
STEEL = (31, 57, 77, 255)
STEEL_LIGHT = (55, 93, 114, 255)
CYAN = (82, 200, 231, 255)
CYAN_BRIGHT = (124, 231, 255, 255)
ORANGE = (255, 165, 58, 255)
ORANGE_BRIGHT = (255, 206, 105, 255)
TEXT = (234, 243, 249, 255)
TEXT_DIM = (155, 180, 198, 255)

SCALE = 4
PANEL_SLICE_MARGIN = 14


def scaled_box(box: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    return tuple(value * SCALE for value in box)


def chamfer_polygon(
    width: int,
    height: int,
    cut: int,
    inset: int = 0,
) -> list[tuple[int, int]]:
    left = inset
    top = inset
    right = width - inset
    bottom = height - inset
    return [
        (left + cut, top),
        (right - cut, top),
        (right, top + cut),
        (right, bottom - cut),
        (right - cut, bottom),
        (left + cut, bottom),
        (left, bottom - cut),
        (left, top + cut),
    ]


def gradient_image(
    width: int,
    height: int,
    top: tuple[int, int, int, int],
    bottom: tuple[int, int, int, int],
    horizontal: bool = False,
) -> Image.Image:
    start = np.array(top, dtype=np.float32)
    end = np.array(bottom, dtype=np.float32)
    if horizontal:
        t = np.linspace(0.0, 1.0, width, dtype=np.float32)[None, :, None]
        values = start[None, None, :] * (1.0 - t) + end[None, None, :] * t
        values = np.repeat(values, height, axis=0)
    else:
        t = np.linspace(0.0, 1.0, height, dtype=np.float32)[:, None, None]
        values = start[None, None, :] * (1.0 - t) + end[None, None, :] * t
        values = np.repeat(values, width, axis=1)
    return Image.fromarray(np.clip(values, 0, 255).astype(np.uint8), "RGBA")


def sliced_panel_gradient(
    width: int,
    height: int,
    top: tuple[int, int, int, int],
    bottom: tuple[int, int, int, int],
    edge_fraction: float = 0.10,
) -> Image.Image:
    """Keep the preserved panel rim bright while stretching the middle ramp."""
    margin = PANEL_SLICE_MARGIN * SCALE
    t = np.interp(
        np.arange(height),
        [0, margin - 1, height - margin, height - 1],
        [0.0, edge_fraction, 1.0 - edge_fraction, 1.0],
    ).astype(np.float32)[:, None, None]
    start = np.array(top, dtype=np.float32)
    end = np.array(bottom, dtype=np.float32)
    values = start * (1.0 - t) + end * t
    values = np.repeat(values, width, axis=1)
    return Image.fromarray(np.clip(values, 0, 255).astype(np.uint8), "RGBA")


def paste_polygon(
    canvas: Image.Image,
    polygon: list[tuple[int, int]],
    fill: tuple[int, int, int, int] | Image.Image,
) -> None:
    mask = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(mask).polygon(polygon, fill=255)
    if isinstance(fill, Image.Image):
        canvas.paste(fill, (0, 0), mask)
    else:
        layer = Image.new("RGBA", canvas.size, fill)
        canvas.paste(layer, (0, 0), mask)


def outline_polygon(
    canvas: Image.Image,
    polygon: list[tuple[int, int]] | tuple[int, ...],
    color: tuple[int, int, int, int],
    width: int,
) -> None:
    draw = ImageDraw.Draw(canvas)
    points = list(polygon)
    draw.line(points + [points[0]], fill=color, width=width, joint="curve")


def downsample(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return image.resize(size, Image.Resampling.LANCZOS)


def make_panel_frame(
    size: tuple[int, int],
    cut: int,
    border: int,
    accent: tuple[int, int, int, int],
    filename: str,
) -> None:
    width, height = size
    canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
    outer = chamfer_polygon(width, height, cut)
    outer = [(x * SCALE, y * SCALE) for x, y in outer]
    inner_margin = border
    inner = scaled_box((
        inner_margin,
        inner_margin,
        width - inner_margin,
        height - inner_margin,
    ))

    outer_mask = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(outer_mask).polygon(outer, fill=255)
    inner_mask = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(inner_mask).rectangle(inner, fill=255)
    ring_mask = Image.fromarray(
        np.clip(
            np.asarray(outer_mask, dtype=np.int16)
            - np.asarray(inner_mask, dtype=np.int16),
            0,
            255,
        ).astype(np.uint8),
        "L",
    )
    gradient = sliced_panel_gradient(
        width * SCALE,
        height * SCALE,
        STEEL_LIGHT,
        PANEL_BG,
    )
    canvas.paste(gradient, (0, 0), ring_mask)
    outline_polygon(canvas, outer, (4, 12, 21, 255), 3 * SCALE)
    inner_x0, inner_y0, inner_x1, inner_y1 = scaled_box((
        border - 2,
        border - 2,
        width - border + 2,
        height - border + 2,
    ))
    outline_polygon(
        canvas,
        [
            (inner_x0, inner_y0),
            (inner_x1, inner_y0),
            (inner_x1, inner_y1),
            (inner_x0, inner_y1),
        ],
        (66, 139, 168, 235),
        3 * SCALE,
    )

    draw = ImageDraw.Draw(canvas)
    draw.line(
        (cut * SCALE, 2 * SCALE, (width - cut) * SCALE, 2 * SCALE),
        fill=accent,
        width=2 * SCALE,
    )
    for x in (cut - 2, width - cut + 2):
        draw.rectangle(
            scaled_box((x - 2, border - 1, x + 2, border + 2)),
            fill=accent,
        )
    downsample(canvas, size).save(OUTPUT_ROOT / filename)


def make_panel_fill(size: tuple[int, int], filename: str) -> None:
    width, height = size
    image = gradient_image(
        width * SCALE,
        height * SCALE,
        (22, 47, 68, 255),
        (10, 25, 40, 255),
    )
    final = downsample(image, size)
    final.save(OUTPUT_ROOT / filename)


def make_button(
    size: tuple[int, int],
    top: tuple[int, int, int, int],
    bottom: tuple[int, int, int, int],
    border: tuple[int, int, int, int],
    filename: str,
    cut: int = 7,
    inner_plate: bool = False,
) -> None:
    width, height = size
    canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
    polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, cut)]
    gradient = gradient_image(width * SCALE, height * SCALE, top, bottom)
    paste_polygon(canvas, polygon, gradient)
    outline_polygon(canvas, polygon, (2, 8, 15, 255), 3 * SCALE)
    inner = chamfer_polygon(width, height, max(2, cut - 2), inset=2)
    outline_polygon(
        canvas,
        [(x * SCALE, y * SCALE) for x, y in inner],
        border,
        2 * SCALE,
    )
    draw = ImageDraw.Draw(canvas)
    draw.line(
        ((cut + 2) * SCALE, 3 * SCALE, (width - cut - 2) * SCALE, 3 * SCALE),
        fill=tuple(min(255, c + 35) if i < 3 else c for i, c in enumerate(border)),
        width=SCALE,
    )
    if inner_plate and height >= 44:
        plate = scaled_box((14, height // 3, width - 14, height - height // 3))
        plate_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        ImageDraw.Draw(plate_layer).rounded_rectangle(
            plate,
            radius=5 * SCALE,
            fill=(4, 13, 23, 95),
        )
        canvas.alpha_composite(plate_layer)
    downsample(canvas, size).save(OUTPUT_ROOT / filename)


def make_item_slot() -> None:
    image = Image.new("RGBA", (20 * SCALE, 20 * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rectangle(scaled_box((0, 0, 19, 19)), fill=(11, 27, 42, 255))
    draw.rectangle(scaled_box((1, 1, 18, 18)), fill=(16, 36, 54, 255))
    draw.rectangle(scaled_box((2, 2, 17, 17)), outline=(36, 73, 94, 255), width=SCALE)
    draw.line(scaled_box((2, 2, 17, 2)), fill=(82, 152, 177, 255), width=SCALE)
    draw.line(scaled_box((2, 2, 2, 17)), fill=(59, 107, 130, 255), width=SCALE)
    final = downsample(image, (20, 20))
    final.save(OUTPUT_ROOT / "item_slot_20.png")

    preview = Image.new("RGBA", (68, 68), NAVY_DARK)
    for row in range(3):
        for column in range(3):
            preview.alpha_composite(final, (2 + column * 22, 2 + row * 22))
    preview.resize((204, 204), Image.Resampling.NEAREST).save(
        OUTPUT_ROOT / "item_slot_3x3_preview.png"
    )


def make_progress_assets() -> None:
    track_size = (32, 12)
    track = Image.new("RGBA", (track_size[0] * SCALE, track_size[1] * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(track)
    draw.rectangle(scaled_box((0, 0, 31, 11)), fill=(3, 10, 17, 255))
    draw.rectangle(scaled_box((1, 1, 30, 10)), fill=(10, 24, 36, 255))
    draw.rectangle(scaled_box((2, 2, 29, 9)), outline=(46, 91, 112, 255), width=SCALE)
    downsample(track, track_size).save(OUTPUT_ROOT / "progress_track_9slice.png")

    for name, top, bottom in (
        ("progress_fill_cyan_9slice.png", (116, 235, 255, 255), (29, 131, 198, 255)),
        ("progress_fill_orange_9slice.png", (255, 209, 100, 255), (245, 127, 32, 255)),
    ):
        fill = gradient_image(16 * SCALE, 12 * SCALE, top, bottom)
        downsample(fill, (16, 12)).save(OUTPUT_ROOT / name)

    plate_size = (32, 14)
    plate = Image.new("RGBA", (plate_size[0] * SCALE, plate_size[1] * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(plate)
    draw.rectangle(scaled_box((0, 0, 31, 13)), fill=(4, 13, 22, 255))
    draw.rectangle(scaled_box((1, 1, 30, 12)), fill=(26, 52, 70, 255))
    draw.rectangle(scaled_box((2, 2, 29, 11)), outline=(78, 135, 158, 255), width=SCALE)
    downsample(plate, plate_size).save(OUTPUT_ROOT / "progress_label_plate_9slice.png")


def make_task_rows() -> None:
    for name, fill_top, fill_bottom, border, accent in (
        (
            "task_row_normal_9slice.png",
            (21, 43, 61, 255),
            (10, 25, 39, 255),
            (66, 107, 128, 255),
            (58, 112, 139, 255),
        ),
        (
            "task_row_selected_9slice.png",
            (22, 58, 78, 255),
            (11, 35, 53, 255),
            CYAN,
            ORANGE,
        ),
    ):
        width, height = 48, 20
        canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
        polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 5)]
        paste_polygon(
            canvas,
            polygon,
            gradient_image(width * SCALE, height * SCALE, fill_top, fill_bottom),
        )
        outline_polygon(canvas, polygon, (2, 8, 14, 255), 3 * SCALE)
        outline_polygon(
            canvas,
            [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 4, 2)],
            border,
            2 * SCALE,
        )
        downsample(canvas, (width, height)).save(OUTPUT_ROOT / name)


def make_inner_plate() -> None:
    width, height = 36, 18
    canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
    polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 6)]
    paste_polygon(canvas, polygon, (4, 13, 23, 165))
    outline_polygon(
        canvas,
        [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 6, 1)],
        (73, 122, 143, 150),
        2 * SCALE,
    )
    downsample(canvas, (width, height)).save(
        OUTPUT_ROOT / "button_inner_plate_9slice.png"
    )


def make_tabs() -> None:
    for name, top, bottom, border in (
        (
            "tab_normal_9slice.png",
            (27, 52, 69, 255),
            (10, 24, 37, 255),
            (73, 116, 136, 255),
        ),
        (
            "tab_selected_9slice.png",
            (29, 92, 121, 255),
            (11, 47, 71, 255),
            CYAN_BRIGHT,
        ),
    ):
        width, height = 40, 20
        canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
        polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 6)]
        paste_polygon(
            canvas,
            polygon,
            gradient_image(width * SCALE, height * SCALE, top, bottom),
        )
        outline_polygon(canvas, polygon, (2, 8, 14, 255), 3 * SCALE)
        outline_polygon(
            canvas,
            [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 5, 2)],
            border,
            2 * SCALE,
        )
        downsample(canvas, (width, height)).save(OUTPUT_ROOT / name)


def make_stage_cards() -> None:
    variants = (
        (
            "stage_card_normal_9slice.png",
            (20, 43, 61, 255),
            (9, 23, 37, 255),
            (72, 116, 137, 255),
        ),
        (
            "stage_card_selected_9slice.png",
            (24, 65, 88, 255),
            (11, 37, 57, 255),
            CYAN_BRIGHT,
        ),
        (
            "stage_card_locked_9slice.png",
            (42, 48, 54, 255),
            (22, 27, 32, 255),
            (84, 92, 99, 255),
        ),
        (
            "stage_card_completed_9slice.png",
            (20, 60, 57, 255),
            (10, 35, 38, 255),
            (118, 229, 180, 255),
        ),
    )
    for name, top, bottom, border in variants:
        width, height = 48, 24
        canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
        polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 7)]
        paste_polygon(
            canvas,
            polygon,
            gradient_image(width * SCALE, height * SCALE, top, bottom),
        )
        outline_polygon(canvas, polygon, (2, 8, 14, 255), 3 * SCALE)
        outline_polygon(
            canvas,
            [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 6, 2)],
            border,
            2 * SCALE,
        )
        downsample(canvas, (width, height)).save(OUTPUT_ROOT / name)


def make_toast() -> None:
    width, height = 40, 20
    canvas = Image.new("RGBA", (width * SCALE, height * SCALE), (0, 0, 0, 0))
    polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 6)]
    paste_polygon(canvas, polygon, (4, 14, 25, 218))
    outline_polygon(canvas, polygon, (1, 7, 12, 240), 3 * SCALE)
    outline_polygon(
        canvas,
        [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(width, height, 5, 2)],
        (71, 157, 185, 230),
        2 * SCALE,
    )
    downsample(canvas, (width, height)).save(OUTPUT_ROOT / "toast_bg_9slice.png")


def make_simple_icons() -> None:
    size = 32

    def canvas() -> tuple[Image.Image, ImageDraw.ImageDraw]:
        image = Image.new("RGBA", (size * SCALE, size * SCALE), (0, 0, 0, 0))
        return image, ImageDraw.Draw(image)

    image, draw = canvas()
    draw.line([(6 * SCALE, 16 * SCALE), (13 * SCALE, 23 * SCALE), (26 * SCALE, 9 * SCALE)], fill=(113, 239, 182, 255), width=3 * SCALE, joint="curve")
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_check_32.png")

    image, draw = canvas()
    draw.rounded_rectangle(scaled_box((7, 14, 25, 27)), radius=2 * SCALE, outline=CYAN_BRIGHT, width=2 * SCALE)
    draw.arc(scaled_box((10, 6, 22, 20)), 180, 360, fill=CYAN_BRIGHT, width=3 * SCALE)
    draw.ellipse(scaled_box((14, 18, 18, 22)), fill=CYAN_BRIGHT)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_lock_32.png")

    image, draw = canvas()
    draw.ellipse(scaled_box((4, 4, 28, 28)), outline=CYAN, width=2 * SCALE)
    draw.ellipse(scaled_box((14, 9, 18, 13)), fill=CYAN_BRIGHT)
    draw.line(scaled_box((16, 15, 16, 23)), fill=CYAN_BRIGHT, width=3 * SCALE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_info_32.png")

    image, draw = canvas()
    draw.polygon([(16 * SCALE, 4 * SCALE), (29 * SCALE, 27 * SCALE), (3 * SCALE, 27 * SCALE)], outline=(255, 187, 81, 255), width=2 * SCALE)
    draw.line(scaled_box((16, 12, 16, 20)), fill=ORANGE_BRIGHT, width=3 * SCALE)
    draw.ellipse(scaled_box((14, 22, 18, 26)), fill=ORANGE_BRIGHT)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_warning_32.png")

    image, draw = canvas()
    draw.ellipse(scaled_box((4, 4, 28, 28)), outline=(255, 106, 106, 255), width=2 * SCALE)
    draw.line(scaled_box((10, 10, 22, 22)), fill=(255, 106, 106, 255), width=3 * SCALE)
    draw.line(scaled_box((22, 10, 10, 22)), fill=(255, 106, 106, 255), width=3 * SCALE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_error_32.png")

    image, draw = canvas()
    draw.line([(20 * SCALE, 7 * SCALE), (10 * SCALE, 16 * SCALE), (20 * SCALE, 25 * SCALE)], fill=CYAN_BRIGHT, width=3 * SCALE, joint="curve")
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_back_32.png")


def make_icon_buttons() -> None:
    """Draw clean 48x48 action buttons instead of cropping raw concept screenshots."""
    size = 48

    def base_plate() -> tuple[Image.Image, ImageDraw.ImageDraw]:
        image = Image.new("RGBA", (size * SCALE, size * SCALE), (0, 0, 0, 0))
        polygon = [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(size, size, 6)]
        paste_polygon(
            image,
            polygon,
            gradient_image(size * SCALE, size * SCALE, (29, 63, 85, 255), (9, 24, 38, 255)),
        )
        outline_polygon(image, polygon, (2, 8, 14, 255), 2 * SCALE)
        outline_polygon(
            image,
            [(x * SCALE, y * SCALE) for x, y in chamfer_polygon(size, size, 5, 2)],
            (79, 165, 193, 255),
            SCALE,
        )
        return image, ImageDraw.Draw(image)

    # Supply crate: complete, centered, no background from a screenshot.
    image, draw = base_plate()
    draw.rectangle(scaled_box((13, 17, 35, 35)), outline=CYAN_BRIGHT, width=3 * SCALE)
    draw.line(scaled_box((13, 23, 35, 23)), fill=CYAN_BRIGHT, width=2 * SCALE)
    draw.line(scaled_box((24, 17, 24, 35)), fill=CYAN, width=2 * SCALE)
    draw.rectangle(scaled_box((20, 25, 28, 29)), fill=ORANGE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_button_supply_48.png")

    # Warehouse rack: six inventory cells, one highlighted.
    image, draw = base_plate()
    for row in range(2):
        for column in range(3):
            x0 = 13 + column * 8
            y0 = 15 + row * 10
            box = scaled_box((x0, y0, x0 + 6, y0 + 7))
            if row == 0 and column == 1:
                draw.rectangle(box, fill=ORANGE)
            else:
                draw.rectangle(box, outline=CYAN_BRIGHT, width=2 * SCALE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_button_warehouse_48.png")

    # Repair wrench: clean diagonal tool silhouette.
    image, draw = base_plate()
    draw.line([(14 * SCALE, 35 * SCALE), (31 * SCALE, 18 * SCALE)], fill=CYAN_BRIGHT, width=6 * SCALE)
    draw.ellipse(scaled_box((28, 10, 42, 24)), outline=CYAN_BRIGHT, width=4 * SCALE)
    draw.ellipse(scaled_box((13, 29, 22, 38)), fill=ORANGE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_button_repair_48.png")

    # Upgrade core: chevrons plus core diamond.
    image, draw = base_plate()
    draw.line([(14 * SCALE, 22 * SCALE), (24 * SCALE, 12 * SCALE), (34 * SCALE, 22 * SCALE)], fill=CYAN_BRIGHT, width=4 * SCALE, joint="curve")
    draw.line([(14 * SCALE, 30 * SCALE), (24 * SCALE, 20 * SCALE), (34 * SCALE, 30 * SCALE)], fill=CYAN, width=3 * SCALE, joint="curve")
    draw.polygon([(24 * SCALE, 24 * SCALE), (30 * SCALE, 30 * SCALE), (24 * SCALE, 36 * SCALE), (18 * SCALE, 30 * SCALE)], fill=ORANGE)
    downsample(image, (size, size)).save(OUTPUT_ROOT / "icon_button_upgrade_48.png")


def make_glow(size: tuple[int, int], color: tuple[int, int, int], filename: str) -> None:
    width, height = size
    mask = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask)
    pad = 9
    thickness = 3
    draw.rectangle((pad, pad, width - pad - 1, height - pad - 1), fill=235)
    draw.rectangle(
        (pad + thickness, pad + thickness, width - pad - thickness - 1, height - pad - thickness - 1),
        fill=0,
    )
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    glow = Image.new("RGBA", (width, height), (*color, 0))
    glow.putalpha(mask)
    glow.save(OUTPUT_ROOT / filename)


def make_close_icon() -> None:
    image = Image.new("RGBA", (32 * SCALE, 32 * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    color = (116, 218, 243, 255)
    draw.line(scaled_box((8, 8, 23, 23)), fill=color, width=3 * SCALE)
    draw.line(scaled_box((23, 8, 8, 23)), fill=color, width=3 * SCALE)
    downsample(image, (32, 32)).save(OUTPUT_ROOT / "icon_close_x_32.png")


def build_assets() -> None:
    # Trim only the stretchable interiors. Corner cuts, stroke widths, highlights
    # and glow blur must stay at their final display pixel sizes.
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)

    make_panel_frame((48, 48), 10, 11, CYAN, "panel_frame_9slice.png")
    make_panel_frame((48, 48), 9, 10, CYAN, "mission_panel_frame_9slice.png")
    make_panel_fill((16, 16), "panel_fill_9slice.png")
    make_item_slot()

    make_button(
        (48, 24),
        (35, 63, 83, 255),
        (10, 25, 39, 255),
        (68, 110, 132, 255),
        "nav_button_normal.png",
        cut=8,
    )
    make_button(
        (48, 24),
        (33, 104, 138, 255),
        (11, 52, 83, 255),
        CYAN_BRIGHT,
        "nav_button_selected.png",
        cut=8,
    )
    make_button(
        (48, 24),
        (49, 55, 61, 255),
        (24, 29, 34, 255),
        (87, 95, 101, 255),
        "nav_button_disabled.png",
        cut=8,
    )
    make_button(
        (48, 24),
        ORANGE_BRIGHT,
        ORANGE,
        (255, 223, 137, 255),
        "button_primary.png",
        cut=7,
    )
    make_button(
        (48, 24),
        (228, 135, 37, 255),
        (150, 73, 18, 255),
        (246, 173, 78, 255),
        "button_primary_pressed.png",
        cut=7,
    )
    make_button(
        (48, 24),
        (30, 54, 71, 255),
        (10, 25, 38, 255),
        (72, 116, 136, 255),
        "button_secondary.png",
        cut=6,
    )
    make_button(
        (48, 24),
        (31, 97, 126, 255),
        (12, 48, 75, 255),
        CYAN,
        "button_secondary_selected.png",
        cut=6,
    )
    make_button(
        (48, 24),
        (53, 59, 65, 255),
        (27, 32, 37, 255),
        (91, 99, 105, 255),
        "button_disabled.png",
        cut=6,
    )
    make_button(
        (48, 24),
        (209, 72, 69, 255),
        (115, 31, 34, 255),
        (255, 143, 124, 255),
        "button_danger.png",
        cut=6,
    )
    make_button(
        (48, 24),
        (24, 45, 59, 150),
        (9, 21, 32, 150),
        (87, 144, 164, 210),
        "button_ghost.png",
        cut=6,
    )

    make_progress_assets()
    make_task_rows()
    make_inner_plate()
    make_tabs()
    make_stage_cards()
    make_toast()
    make_simple_icons()
    make_icon_buttons()
    make_glow((56, 56), (255, 157, 45), "glow_orange_9slice.png")
    make_glow((56, 56), (68, 202, 244), "glow_cyan_9slice.png")
    make_close_icon()


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def text(
    draw: ImageDraw.ImageDraw,
    position: tuple[int, int],
    value: str,
    size: int,
    fill: tuple[int, int, int, int],
    anchor: str = "la",
    stroke: int = 1,
) -> None:
    draw.text(
        position,
        value,
        font=font(size),
        fill=fill,
        anchor=anchor,
        stroke_width=stroke,
        stroke_fill=(3, 9, 15, 230),
    )


def nine_slice(
    image: Image.Image,
    size: tuple[int, int],
    margin: int = 18,
) -> Image.Image:
    """Expand a sliced-friendly PNG without scaling its corners."""
    target_width, target_height = size
    source_width, source_height = image.size
    margin_x = min(margin, source_width // 2)
    margin_y = min(margin, source_height // 2)
    assert margin_x * 2 < source_width and margin_y * 2 < source_height, (
        f"nine-slice source {image.size} has no stretchable center for margin {margin}"
    )
    result = Image.new("RGBA", size, (0, 0, 0, 0))
    x_stops = (0, margin_x, source_width - margin_x, source_width)
    y_stops = (0, margin_y, source_height - margin_y, source_height)
    x_targets = (0, margin_x, target_width - margin_x, target_width)
    y_targets = (0, margin_y, target_height - margin_y, target_height)
    for row in range(3):
        for column in range(3):
            source = image.crop((
                x_stops[column],
                y_stops[row],
                x_stops[column + 1],
                y_stops[row + 1],
            ))
            target_size = (
                x_targets[column + 1] - x_targets[column],
                y_targets[row + 1] - y_targets[row],
            )
            if target_size[0] <= 0 or target_size[1] <= 0:
                continue
            if source.size != target_size:
                source = source.resize(target_size, Image.Resampling.LANCZOS)
            result.alpha_composite(source, (x_targets[column], y_targets[row]))
    return result


def compose_preview() -> None:
    canvas = Image.open(BACKGROUND).convert("RGBA")
    draw = ImageDraw.Draw(canvas, "RGBA")
    load = lambda name: Image.open(OUTPUT_ROOT / name).convert("RGBA")

    # Header: fill and frame are separate nine-slice-capable layers.
    fill = load("panel_fill_9slice.png").resize((1320, 68), Image.Resampling.LANCZOS)
    frame = nine_slice(load("panel_frame_9slice.png"), (1320, 68), margin=14)
    canvas.alpha_composite(fill, (12, 10))
    canvas.alpha_composite(frame, (12, 10))
    text(draw, (34, 24), "开发机师", 32, TEXT, stroke=1)
    text(draw, (224, 34), "主城 / 作战指挥中心", 17, CYAN_BRIGHT, stroke=1)
    for x, label, value, color in (
        (520, "指挥等级", "Lv.01", CYAN_BRIGHT),
        (704, "主进度", "0%", CYAN_BRIGHT),
        (856, "金属", "1,240", ORANGE_BRIGHT),
        (994, "晶体", "36", CYAN_BRIGHT),
        (1122, "完整度", "100%", (128, 235, 172, 255)),
    ):
        text(draw, (x, 23), label, 12, TEXT_DIM, stroke=1)
        text(draw, (x, 43), value, 19, color, stroke=1)

    # Navigation: button base and optional glow are separate.
    nav = (
        ("主城战役", "nav_button_selected.png", True),
        ("机库", "nav_button_normal.png", False),
        ("探索", "nav_button_normal.png", False),
        ("竞技", "nav_button_normal.png", False),
    )
    for index, (label, asset, selected) in enumerate(nav):
        x, y = 22, 144 + index * 72
        if selected:
            canvas.alpha_composite(
                nine_slice(load("glow_cyan_9slice.png"), (174, 66), margin=24),
                (16, y - 2),
            )
        sprite = nine_slice(load(asset), (170, 56), margin=10)
        canvas.alpha_composite(sprite, (20, y))
        text(
            draw,
            (105, y + 28),
            label,
            18,
            TEXT if selected else TEXT_DIM,
            anchor="mm",
            stroke=1,
        )

    # Mission panel and task rows; no node rings or routes on the main UI.
    canvas.alpha_composite(
        load("panel_fill_9slice.png").resize((246, 458), Image.Resampling.LANCZOS),
        (1076, 106),
    )
    canvas.alpha_composite(
        nine_slice(load("mission_panel_frame_9slice.png"), (246, 458), margin=14),
        (1076, 106),
    )
    text(draw, (1098, 117), "当前任务", 19, CYAN_BRIGHT, stroke=1)

    thumb = Image.open(MAP_THUMB).convert("RGB").resize((198, 108), Image.Resampling.LANCZOS).convert("RGBA")
    canvas.alpha_composite(thumb, (1100, 154))
    draw.rectangle((1099, 153, 1298, 262), outline=(58, 178, 211, 230), width=2)
    text(draw, (1100, 276), "1-1 公路检查站", 20, TEXT, stroke=1)

    for y, label, selected in (
        (318, "消灭检查站驻军 (0/1)", True),
        (364, "清理侧翼巡逻队 (0/1)", False),
    ):
        row_asset = "task_row_selected_9slice.png" if selected else "task_row_normal_9slice.png"
        row = nine_slice(load(row_asset), (198, 38), margin=8)
        canvas.alpha_composite(row, (1100, y))
        text(
            draw,
            (1122, y + 19),
            label,
            13,
            TEXT if selected else TEXT_DIM,
            anchor="lm",
            stroke=1,
        )

    canvas.alpha_composite(
        nine_slice(load("progress_label_plate_9slice.png"), (104, 26), margin=5),
        (1100, 424),
    )
    text(draw, (1152, 437), "当前进度", 13, TEXT_DIM, anchor="mm", stroke=1)
    canvas.alpha_composite(
        nine_slice(load("progress_track_9slice.png"), (198, 20), margin=4),
        (1100, 462),
    )
    canvas.alpha_composite(
        nine_slice(load("progress_fill_cyan_9slice.png"), (82, 12), margin=4),
        (1105, 466),
    )
    text(draw, (1199, 472), "1 / 2", 13, TEXT, anchor="mm", stroke=1)
    text(draw, (1100, 494), "首次通关奖励", 12, TEXT_DIM, stroke=1)
    text(draw, (1100, 516), "金属 +80   晶体 +2", 14, ORANGE_BRIGHT, stroke=1)

    # Bottom icon buttons.
    for x, asset_name, label, state_text, state_color in (
        (782, "icon_button_warehouse_48.png", "仓库", "5项", TEXT_DIM),
        (856, "icon_button_supply_48.png", "补给", "40金+1晶", CYAN_BRIGHT),
        (929, "icon_button_repair_48.png", "维修", "已完好", TEXT_DIM),
        (1003, "icon_button_upgrade_48.png", "升级", "缺100金2晶", ORANGE_BRIGHT),
    ):
        icon = load(asset_name).resize((52, 52), Image.Resampling.LANCZOS)
        canvas.alpha_composite(icon, (x, 664))
        text(draw, (x + 29, 731), label, 12, TEXT_DIM, anchor="mm", stroke=1)
        text(draw, (x + 29, 747), state_text, 10, state_color, anchor="mm", stroke=1)

    # Primary action: clean button and separate glow overlay.
    canvas.alpha_composite(
        nine_slice(load("glow_orange_9slice.png"), (220, 70), margin=24),
        (1080, 678),
    )
    primary = nine_slice(load("button_primary.png"), (208, 58), margin=10)
    canvas.alpha_composite(primary, (1086, 684))
    text(draw, (1190, 713), "出击", 25, (35, 24, 13, 255), anchor="mm", stroke=0)

    canvas.convert("RGB").save(LAYOUT_PREVIEW, quality=92, optimize=True)


def build_contact_sheet() -> None:
    names = [
        "panel_frame_9slice.png",
        "panel_fill_9slice.png",
        "item_slot_20.png",
        "mission_panel_frame_9slice.png",
        "icon_close_x_32.png",
        "nav_button_normal.png",
        "nav_button_selected.png",
        "nav_button_disabled.png",
        "button_primary.png",
        "button_primary_pressed.png",
        "button_secondary.png",
        "button_secondary_selected.png",
        "button_disabled.png",
        "button_danger.png",
        "button_ghost.png",
        "button_inner_plate_9slice.png",
        "tab_normal_9slice.png",
        "tab_selected_9slice.png",
        "stage_card_normal_9slice.png",
        "stage_card_selected_9slice.png",
        "stage_card_locked_9slice.png",
        "stage_card_completed_9slice.png",
        "toast_bg_9slice.png",
        "icon_back_32.png",
        "icon_check_32.png",
        "icon_lock_32.png",
        "icon_info_32.png",
        "icon_warning_32.png",
        "icon_error_32.png",
        "icon_button_supply_48.png",
        "icon_button_warehouse_48.png",
        "icon_button_repair_48.png",
        "icon_button_upgrade_48.png",
        "progress_track_9slice.png",
        "progress_fill_cyan_9slice.png",
        "progress_fill_orange_9slice.png",
        "progress_label_plate_9slice.png",
        "task_row_normal_9slice.png",
        "task_row_selected_9slice.png",
        "glow_orange_9slice.png",
        "glow_cyan_9slice.png",
    ]
    cell_width, cell_height = 188, 112
    columns = 4
    rows = (len(names) + columns - 1) // columns
    sheet = Image.new("RGBA", (columns * cell_width, rows * cell_height), (5, 11, 19, 255))
    draw = ImageDraw.Draw(sheet)
    for index, name in enumerate(names):
        column = index % columns
        row = index // columns
        x = column * cell_width
        y = row * cell_height
        image = Image.open(OUTPUT_ROOT / name).convert("RGBA")
        image.thumbnail((154, 72), Image.Resampling.LANCZOS)
        sheet.alpha_composite(
            image,
            (x + (cell_width - image.width) // 2, y + 8 + (72 - image.height) // 2),
        )
        draw.text(
            (x + cell_width // 2, y + 95),
            name.replace("_9slice", ""),
            font=font(10),
            fill=(170, 194, 210, 255),
            anchor="mm",
        )
    sheet.convert("RGB").save(CONTACT_SHEET, optimize=True)


def main() -> None:
    build_assets()
    compose_preview()
    build_contact_sheet()
    print(f"modular assets: {OUTPUT_ROOT}")
    print(f"layout preview: {LAYOUT_PREVIEW}")
    print(f"contact sheet: {CONTACT_SHEET}")


if __name__ == "__main__":
    main()
