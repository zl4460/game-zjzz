#!/usr/bin/env python3
"""Build the stylized main-hub art plate used behind MainUI."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[3] / "Zjzz"
OUTPUT = ROOT / "assets/resources/ui/MainUI/main_base_v2.png"
WIDTH = 1334
HEIGHT = 750


def lerp(a: int, b: int, value: float) -> int:
    return round(a + (b - a) * value)


def gradient() -> Image.Image:
    image = Image.new("RGB", (WIDTH, HEIGHT))
    pixels = image.load()
    for y in range(HEIGHT):
        ratio = y / (HEIGHT - 1)
        top = (8, 20, 34)
        bottom = (24, 36, 48)
        color = tuple(lerp(top[i], bottom[i], ratio) for i in range(3))
        for x in range(WIDTH):
            side = abs(x - WIDTH / 2) / (WIDTH / 2)
            shade = 1 - side * 0.12
            pixels[x, y] = tuple(min(255, round(value * shade)) for value in color)
    return image.convert("RGBA")


def polygon(draw: ImageDraw.ImageDraw, points, fill, outline=None, width=1):
    draw.polygon(points, fill=fill)
    if outline:
        draw.line(points + [points[0]], fill=outline, width=width, joint="curve")


def glow_layer():
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.ellipse((370, 235, 950, 670), fill=(20, 175, 242, 42))
    draw.ellipse((475, 315, 860, 600), fill=(82, 220, 255, 40))
    draw.rectangle((285, 116, 1030, 130), fill=(42, 188, 255, 30))
    draw.rectangle((90, 570, 1244, 584), fill=(32, 143, 210, 24))
    return layer.filter(ImageFilter.GaussianBlur(22))


def draw_hangar(draw: ImageDraw.ImageDraw):
    # Low-detail geometric hangar frame, intentionally kept away from the hero.
    polygon(
        draw,
        [(0, 168), (225, 112), (348, 188), (348, 558), (0, 610)],
        (15, 30, 44, 255),
        (44, 102, 133, 255),
        3,
    )
    polygon(
        draw,
        [(1334, 168), (1109, 112), (986, 188), (986, 558), (1334, 610)],
        (15, 30, 44, 255),
        (44, 102, 133, 255),
        3,
    )
    for x in (78, 146, 214):
        draw.line((x, 166, x, 584), fill=(26, 59, 78, 255), width=2)
    for x in (1118, 1186, 1254):
        draw.line((x, 166, x, 584), fill=(26, 59, 78, 255), width=2)

    # Receding floor rails.
    for offset in (-300, -180, 180, 300):
        draw.line(
            (WIDTH / 2 + offset * 0.25, 430, WIDTH / 2 + offset, 750),
            fill=(28, 75, 94, 220),
            width=3,
        )
    for y in (548, 594, 650, 714):
        draw.line((280, y, 1054, y), fill=(28, 67, 84, 180), width=2)


def draw_platform(draw: ImageDraw.ImageDraw):
    center = (667, 438)
    draw.ellipse((397, 300, 937, 650), fill=(22, 42, 56, 255), outline=(48, 125, 157, 255), width=4)
    draw.ellipse((430, 326, 904, 614), fill=(31, 54, 68, 255), outline=(58, 170, 208, 255), width=3)
    draw.ellipse((485, 358, 849, 565), fill=(23, 43, 57, 255), outline=(71, 199, 234, 255), width=3)
    draw.ellipse((548, 393, 786, 516), fill=(14, 29, 41, 255), outline=(96, 218, 247, 255), width=2)
    draw.line((558, 438, 776, 438), fill=(71, 170, 201, 255), width=2)
    draw.line((667, 374, 667, 502), fill=(71, 170, 201, 255), width=2)
    for x in (450, 884):
        draw.rectangle((x - 5, 421, x + 5, 454), fill=(255, 143, 54, 255))


def draw_accents(draw: ImageDraw.ImageDraw):
    for x, y, width in [
        (186, 222, 88),
        (1060, 222, 88),
        (260, 618, 110),
        (964, 618, 110),
    ]:
        draw.rectangle((x, y, x + width, y + 4), fill=(50, 194, 238, 255))
    for x, y in [(218, 264), (1116, 264), (331, 574), (1003, 574)]:
        draw.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 150, 58, 255))


def draw_vignette(image: Image.Image) -> Image.Image:
    vignette = Image.new("L", (WIDTH, HEIGHT), 0)
    draw = ImageDraw.Draw(vignette)
    draw.ellipse((-240, -180, WIDTH + 240, HEIGHT + 180), fill=255)
    vignette = vignette.filter(ImageFilter.GaussianBlur(120))
    dark = Image.new("RGBA", (WIDTH, HEIGHT), (0, 4, 10, 205))
    return Image.composite(image, dark, vignette)


def build():
    image = gradient()
    image.alpha_composite(glow_layer())
    draw = ImageDraw.Draw(image)
    draw_hangar(draw)
    draw_platform(draw)
    draw_accents(draw)
    image = draw_vignette(image)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(OUTPUT, quality=92, optimize=True)
    print(OUTPUT)


if __name__ == "__main__":
    build()
