#!/usr/bin/env python3
"""Build the steel-and-amber control surfaces for the workshop MainUI."""

from __future__ import annotations

from PIL import Image, ImageDraw, ImageFilter

from build_war_hud_assets import (
    SUPERSAMPLE,
    beveled_plate,
    mask_from_draw,
    save,
    scaled_box,
)


AMBER = ((205, 116, 24), (255, 180, 53), (92, 46, 13))
STEEL = ((66, 67, 62), (184, 180, 160), (25, 27, 26))
RED = ((164, 46, 31), (248, 101, 57), (77, 24, 18))


def workshop_gradient(
    size: tuple[int, int],
    accent: tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]],
    *,
    strong: bool,
) -> Image.Image:
    image = Image.new("RGBA", size)
    draw = ImageDraw.Draw(image)
    amount = 0.58 if strong else 0.26
    dark, bright, shadow = accent
    for y in range(size[1]):
        ratio = y / max(1, size[1] - 1)
        warm = amount * (0.35 if strong else 0.12)
        top = (
            round(38 - ratio * 13 + bright[0] * warm),
            round(39 - ratio * 13 + bright[1] * warm * 0.84),
            round(36 - ratio * 12 + bright[2] * warm * 0.45),
            255,
        )
        bottom = (
            round(19 + shadow[0] * amount * 0.18),
            round(21 + shadow[1] * amount * 0.18),
            round(20 + shadow[2] * amount * 0.15),
            255,
        )
        color = tuple(round(top[i] * (1 - ratio) + bottom[i] * ratio) for i in range(4))
        draw.line((0, y, size[0], y), fill=color)
    draw.ellipse(
        (-size[0] * 0.16, -size[1] * 0.72, size[0] * 0.94, size[1] * 0.40),
        fill=(*bright, round(26 + amount * 30)),
    )
    return image


def brushed_lines(
    draw: ImageDraw.ImageDraw,
    width: int,
    height: int,
    *,
    step: int = 17,
    alpha: int = 13,
) -> None:
    for y in range(10, height - 10, step):
        draw.line(
            (0, y * SUPERSAMPLE, width * SUPERSAMPLE, (y + 3) * SUPERSAMPLE),
            fill=(224, 213, 186, alpha),
            width=SUPERSAMPLE,
        )


def panel() -> Image.Image:
    width, height = 256, 144
    canvas, draw = scaled_box(width, height)
    size = canvas.size
    points = beveled_plate(size[0], size[1], cut=15 * SUPERSAMPLE)

    shadow = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(
        [(x + 2 * SUPERSAMPLE, y + 6 * SUPERSAMPLE) for x, y in points],
        fill=(0, 0, 0, 146),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(5 * SUPERSAMPLE)))

    mask = mask_from_draw(size, lambda painter: painter.polygon(points, fill=255))
    canvas.alpha_composite(
        Image.composite(
            workshop_gradient(size, STEEL, strong=False),
            Image.new("RGBA", size),
            mask,
        )
    )
    draw = ImageDraw.Draw(canvas)
    brushed_lines(draw, width, height)
    draw.polygon(points, outline=(174, 151, 103, 255), width=2 * SUPERSAMPLE)

    inset = 5 * SUPERSAMPLE
    draw.line(
        ((16 + inset) * SUPERSAMPLE, 9 * SUPERSAMPLE, (width - 16) * SUPERSAMPLE, 9 * SUPERSAMPLE),
        fill=(*AMBER[1], 170),
        width=2 * SUPERSAMPLE,
    )
    draw.rectangle(
        (
            10 * SUPERSAMPLE,
            9 * SUPERSAMPLE,
            25 * SUPERSAMPLE,
            22 * SUPERSAMPLE,
        ),
        fill=(*AMBER[1], 220),
    )
    draw.line(
        ((15 + inset) * SUPERSAMPLE, (height - 14) * SUPERSAMPLE, (width - 34) * SUPERSAMPLE, (height - 14) * SUPERSAMPLE),
        fill=(104, 98, 80, 190),
        width=SUPERSAMPLE,
    )
    for x in (16, width - 16):
        for y in (16, height - 16):
            draw.ellipse(
                (
                    (x - 2) * SUPERSAMPLE,
                    (y - 2) * SUPERSAMPLE,
                    (x + 2) * SUPERSAMPLE,
                    (y + 2) * SUPERSAMPLE,
                ),
                fill=(222, 203, 155, 210),
            )
    return canvas.resize((width, height), Image.Resampling.LANCZOS)


def button(accent, *, primary: bool) -> Image.Image:
    size_px = 128
    canvas, draw = scaled_box(size_px, size_px)
    size = canvas.size
    side = size_px * SUPERSAMPLE
    points = beveled_plate(side, side, cut=16 * SUPERSAMPLE)

    shadow = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(
        [(x + 2 * SUPERSAMPLE, y + 6 * SUPERSAMPLE) for x, y in points],
        fill=(0, 0, 0, 145),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4 * SUPERSAMPLE)))

    mask = mask_from_draw(size, lambda painter: painter.polygon(points, fill=255))
    canvas.alpha_composite(
        Image.composite(
            workshop_gradient(size, accent, strong=primary),
            Image.new("RGBA", size),
            mask,
        )
    )
    draw = ImageDraw.Draw(canvas)
    brushed_lines(draw, size_px, size_px, step=11, alpha=12)
    draw.polygon(points, outline=(*accent[1], 242), width=2 * SUPERSAMPLE)

    inset = [
        (23 * SUPERSAMPLE, 12 * SUPERSAMPLE),
        (105 * SUPERSAMPLE, 12 * SUPERSAMPLE),
        (116 * SUPERSAMPLE, 23 * SUPERSAMPLE),
        (116 * SUPERSAMPLE, 105 * SUPERSAMPLE),
        (105 * SUPERSAMPLE, 116 * SUPERSAMPLE),
        (23 * SUPERSAMPLE, 116 * SUPERSAMPLE),
        (12 * SUPERSAMPLE, 105 * SUPERSAMPLE),
        (12 * SUPERSAMPLE, 23 * SUPERSAMPLE),
    ]
    draw.polygon(inset, outline=(227, 218, 191, 84), width=SUPERSAMPLE)
    draw.rectangle(
        (
            9 * SUPERSAMPLE,
            58 * SUPERSAMPLE,
            14 * SUPERSAMPLE,
            70 * SUPERSAMPLE,
        ),
        fill=(*accent[1], 220),
    )
    if primary:
        draw.polygon(
            [
                (51 * SUPERSAMPLE, 42 * SUPERSAMPLE),
                (56 * SUPERSAMPLE, 36 * SUPERSAMPLE),
                (76 * SUPERSAMPLE, 36 * SUPERSAMPLE),
                (82 * SUPERSAMPLE, 42 * SUPERSAMPLE),
                (82 * SUPERSAMPLE, 85 * SUPERSAMPLE),
                (76 * SUPERSAMPLE, 91 * SUPERSAMPLE),
                (56 * SUPERSAMPLE, 91 * SUPERSAMPLE),
                (51 * SUPERSAMPLE, 85 * SUPERSAMPLE),
            ],
            fill=(28, 24, 19, 165),
            outline=(255, 223, 153, 175),
            width=SUPERSAMPLE,
        )
        draw.polygon(
            [
                (58 * SUPERSAMPLE, 45 * SUPERSAMPLE),
                (74 * SUPERSAMPLE, 45 * SUPERSAMPLE),
                (77 * SUPERSAMPLE, 61 * SUPERSAMPLE),
                (55 * SUPERSAMPLE, 61 * SUPERSAMPLE),
            ],
            fill=(255, 200, 80, 208),
        )
    return canvas.resize((size_px, size_px), Image.Resampling.LANCZOS)


def bar_track() -> Image.Image:
    width, height = 128, 32
    canvas, draw = scaled_box(width, height)
    size = canvas.size
    points = beveled_plate(size[0], size[1], cut=6 * SUPERSAMPLE)
    mask = mask_from_draw(size, lambda painter: painter.polygon(points, fill=255))
    canvas.alpha_composite(
        Image.composite(
            workshop_gradient(size, STEEL, strong=False),
            Image.new("RGBA", size),
            mask,
        )
    )
    draw = ImageDraw.Draw(canvas)
    draw.polygon(points, outline=(143, 128, 93, 255), width=2 * SUPERSAMPLE)
    draw.line(
        (10 * SUPERSAMPLE, 8 * SUPERSAMPLE, 118 * SUPERSAMPLE, 8 * SUPERSAMPLE),
        fill=(216, 193, 142, 100),
        width=SUPERSAMPLE,
    )
    return canvas.resize((width, height), Image.Resampling.LANCZOS)


def bar_fill() -> Image.Image:
    width, height = 64, 16
    canvas, draw = scaled_box(width, height)
    canvas.alpha_composite(
        workshop_gradient(canvas.size, AMBER, strong=True)
    )
    draw = ImageDraw.Draw(canvas)
    draw.line(
        (0, 2 * SUPERSAMPLE, width * SUPERSAMPLE, 2 * SUPERSAMPLE),
        fill=(255, 220, 143, 220),
        width=SUPERSAMPLE,
    )
    draw.line(
        (0, 13 * SUPERSAMPLE, width * SUPERSAMPLE, 13 * SUPERSAMPLE),
        fill=(116, 55, 12, 220),
        width=SUPERSAMPLE,
    )
    return canvas.resize((width, height), Image.Resampling.LANCZOS)


def build() -> None:
    save(panel(), "panel_workshop", border=40)
    save(button(STEEL, primary=False), "button_workshop", border=24)
    save(button(AMBER, primary=True), "button_workshop_primary", border=24)
    save(button(RED, primary=False), "button_workshop_danger", border=24)
    save(bar_track(), "bar_workshop_track", border=8)
    save(bar_fill(), "bar_workshop_fill", border=0)


if __name__ == "__main__":
    build()
