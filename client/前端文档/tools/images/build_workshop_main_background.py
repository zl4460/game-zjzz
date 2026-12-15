#!/usr/bin/env python3
"""Build the industrial workshop art plate used by the B-style MainUI."""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from build_war_hud_assets import metadata


ROOT = Path(__file__).resolve().parents[3] / "Zjzz"
OUTPUT = ROOT / "assets/resources/ui/MainUI/main_base_workshop_v2.png"
WIDTH = 1334
HEIGHT = 750


def lerp(start: int, end: int, amount: float) -> int:
    return round(start + (end - start) * amount)


def gradient() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT))
    pixels = image.load()
    for y in range(HEIGHT):
        ratio = y / (HEIGHT - 1)
        top = (18, 21, 21)
        bottom = (48, 43, 35)
        color = tuple(lerp(top[i], bottom[i], ratio) for i in range(3))
        for x in range(WIDTH):
            side = abs(x - WIDTH / 2) / (WIDTH / 2)
            shade = 1 - side * 0.18
            pixels[x, y] = tuple(min(255, round(value * shade)) for value in color)
    return image.convert("RGBA")


def polygon(
    draw: ImageDraw.ImageDraw,
    points,
    fill,
    outline=None,
    width=1,
) -> None:
    draw.polygon(points, fill=fill)
    if outline:
        draw.line(points + [points[0]], fill=outline, width=width, joint="curve")


def workshop_glow() -> Image.Image:
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.ellipse((372, 242, 964, 680), fill=(244, 146, 34, 34))
    draw.ellipse((480, 332, 858, 605), fill=(255, 184, 61, 42))
    draw.rectangle((286, 116, 1048, 134), fill=(255, 153, 34, 28))
    draw.rectangle((88, 558, 1246, 590), fill=(238, 135, 24, 22))
    return layer.filter(ImageFilter.GaussianBlur(25))


def lamp_glow() -> Image.Image:
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for x in (338, 667, 996):
        draw.ellipse((x - 42, 134, x + 42, 174), fill=(255, 170, 52, 8))
        draw.ellipse((x - 26, 139, x + 26, 164), fill=(255, 203, 111, 18))
    return layer.filter(ImageFilter.GaussianBlur(12))


def hazard_strip(
    draw: ImageDraw.ImageDraw,
    left: int,
    top: int,
    right: int,
    bottom: int,
) -> None:
    draw.rectangle((left, top, right, bottom), fill=(72, 56, 30, 255))
    step = 18
    for x in range(left - (bottom - top), right, step):
        draw.polygon(
            [
                (x, bottom),
                (x + step // 2, bottom),
                (x + step // 2 + (bottom - top), top),
                (x + (bottom - top), top),
            ],
            fill=(235, 156, 40, 230),
        )


def draw_hangar(draw: ImageDraw.ImageDraw) -> None:
    # Heavy side bays keep the center clear for the live mech.
    polygon(
        draw,
        [(0, 154), (230, 92), (360, 174), (360, 572), (0, 632)],
        (25, 29, 29, 255),
        (91, 79, 59, 255),
        4,
    )
    polygon(
        draw,
        [(1334, 154), (1104, 92), (974, 174), (974, 572), (1334, 632)],
        (25, 29, 29, 255),
        (91, 79, 59, 255),
        4,
    )
    for x in (72, 142, 212):
        draw.line((x, 148, x, 606), fill=(64, 60, 50, 255), width=3)
    for x in (1122, 1192, 1262):
        draw.line((x, 148, x, 606), fill=(64, 60, 50, 255), width=3)

    # Roof trusses and suspended lamps.
    for y in (96, 130):
        draw.line((236, y, 1098, y), fill=(76, 70, 57, 220), width=4)
    for x in range(284, 1060, 96):
        draw.line((x, 92, x + 52, 154), fill=(63, 59, 49, 210), width=3)
        draw.line((x + 52, 154, x + 104, 92), fill=(63, 59, 49, 150), width=2)
    for x in (338, 667, 996):
        draw.rectangle((x - 24, 122, x + 24, 132), fill=(78, 65, 43, 255))
        draw.rectangle((x - 17, 132, x + 17, 137), fill=(255, 188, 82, 230))

    # Workbenches and equipment silhouettes.
    draw.rectangle((38, 399, 292, 548), fill=(35, 38, 35, 255), outline=(89, 77, 58, 255), width=3)
    draw.rectangle((58, 420, 270, 438), fill=(73, 66, 51, 255))
    for x in (74, 142, 210):
        draw.rectangle((x, 456, x + 42, 500), fill=(49, 53, 48, 255), outline=(108, 91, 60, 180), width=2)
    draw.rectangle((1038, 382, 1296, 552), fill=(32, 35, 33, 255), outline=(84, 75, 58, 255), width=3)
    for y in (414, 464, 514):
        draw.rectangle((1062, y, 1272, y + 24), fill=(56, 56, 45, 255), outline=(116, 91, 52, 180), width=2)

    hazard_strip(draw, 0, 602, 360, 618)
    hazard_strip(draw, 974, 602, 1334, 618)


def draw_floor(draw: ImageDraw.ImageDraw) -> None:
    for offset in (-330, -214, 214, 330):
        draw.line(
            (WIDTH / 2 + offset * 0.22, 430, WIDTH / 2 + offset, 750),
            fill=(92, 74, 48, 235),
            width=4,
        )
    for y in (536, 584, 642, 710):
        draw.line((252, y, 1082, y), fill=(74, 65, 48, 200), width=2)
    for y in (560, 616, 676):
        for x in range(284, 1062, 42):
            draw.line((x, y, x + 18, y), fill=(126, 99, 52, 145), width=2)


def draw_platform(draw: ImageDraw.ImageDraw) -> None:
    draw.ellipse((386, 294, 948, 660), fill=(49, 43, 33, 255), outline=(154, 111, 50, 255), width=5)
    draw.ellipse((414, 318, 920, 632), fill=(57, 53, 43, 255), outline=(227, 145, 37, 255), width=4)
    draw.ellipse((468, 351, 866, 590), fill=(35, 35, 32, 255), outline=(255, 174, 50, 255), width=3)
    draw.ellipse((536, 388, 798, 532), fill=(16, 17, 17, 255), outline=(207, 140, 47, 220), width=3)
    draw.line((548, 438, 786, 438), fill=(179, 121, 44, 255), width=3)
    draw.line((667, 366, 667, 516), fill=(179, 121, 44, 255), width=3)

    for angle in (0, 90, 180, 270):
        x = 667 + (270 if angle in (0, 180) else 0) * (1 if angle == 0 else -1 if angle == 180 else 0)
        y = 438 + (225 if angle in (90, 270) else 0) * (1 if angle == 90 else -1 if angle == 270 else 0)
        draw.ellipse((x - 8, y - 8, x + 8, y + 8), fill=(255, 177, 53, 235))

    for inset, alpha in ((12, 105), (24, 170), (44, 80)):
        draw.arc(
            (481 + inset, 361 + inset, 853 - inset, 581 - inset),
            196,
            344,
            fill=(255, 185, 75, alpha),
            width=3,
        )


def vignette(image: Image.Image) -> Image.Image:
    mask = Image.new("L", (WIDTH, HEIGHT), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((-260, -200, WIDTH + 260, HEIGHT + 200), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(125))
    dark = Image.new("RGBA", (WIDTH, HEIGHT), (3, 4, 4, 218))
    return Image.composite(image, dark, mask)


def build() -> None:
    image = gradient()
    image.alpha_composite(workshop_glow())
    image.alpha_composite(lamp_glow())
    draw = ImageDraw.Draw(image)
    draw_hangar(draw)
    draw_floor(draw)
    draw_platform(draw)
    image = vignette(image)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(OUTPUT, quality=92, optimize=True)
    meta = metadata("main_base_workshop_v2", WIDTH, HEIGHT, 0)
    OUTPUT.with_suffix(".png.meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(OUTPUT)


if __name__ == "__main__":
    build()
