#!/usr/bin/env python3
"""Build the flat 2D input expected by Holopix's top-down map generator."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2] / 'holopix_sessions'
OUTPUT = ROOT / 'p0_highway_checkpoint_topdown_input.png'
UPLOAD = ROOT / 'p0_highway_checkpoint_topdown_input_upload.jpg'
SCALE = 2
WIDTH = 1024
HEIGHT = 576

FOREST = '#283332'
DIRT = '#8a7c65'
DIRT_LIGHT = '#97886f'
ROCK = '#555b5c'
ROCK_LIGHT = '#707879'
ROAD = '#353c42'
ROAD_EDGE = '#c0b18d'
CONCRETE = '#7a8586'
CONCRETE_DARK = '#596364'
BUILDING = '#69777d'
BUILDING_LIGHT = '#89979b'
ROOF = '#3e4b53'
BLUE = '#2e7088'
BLUE_LIGHT = '#4c8ca2'
ORANGE = '#d2792e'
WATER = '#315f73'
WHITE = '#e8dfc8'


def point(x: float, y: float) -> tuple[int, int]:
    return round(x * SCALE), round(y * SCALE)


def rectangle(
    draw: ImageDraw.ImageDraw,
    x: float,
    y: float,
    width: float,
    height: float,
    fill: str,
    outline: str | None = None,
    line_width: int = 2,
) -> None:
    draw.rectangle(
        (*point(x, y), *point(x + width, y + height)),
        fill=fill,
        outline=outline,
        width=line_width * SCALE,
    )


def polygon(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[float, float]],
    fill: str,
    outline: str | None = None,
    line_width: int = 2,
) -> None:
    draw.polygon(
        [point(x, y) for x, y in points],
        fill=fill,
        outline=outline,
        width=line_width * SCALE,
    )


def line(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[float, float]],
    fill: str,
    width: int = 2,
) -> None:
    draw.line(
        [point(x, y) for x, y in points],
        fill=fill,
        width=width * SCALE,
        joint='curve',
    )


def building(
    draw: ImageDraw.ImageDraw,
    x: float,
    y: float,
    width: float,
    height: float,
    roof_axis: str = 'horizontal',
) -> None:
    rectangle(draw, x + 7, y + 7, width, height, '#4e4d47')
    rectangle(draw, x, y, width, height, BUILDING, CONCRETE_DARK)
    rectangle(draw, x + 4, y + 4, width - 8, height - 8, ROOF)
    if roof_axis == 'horizontal':
        for offset in range(16, int(width), 18):
            line(draw, [(x + offset, y + 7), (x + offset, y + height - 7)], '#53626a', 1)
    else:
        for offset in range(16, int(height), 14):
            line(draw, [(x + 7, y + offset), (x + width - 7, y + offset)], '#53626a', 1)
    rectangle(draw, x + width * 0.38, y + height - 4, width * 0.24, 8, '#c1a364')


def guard_tower(draw: ImageDraw.ImageDraw, x: float, y: float) -> None:
    rectangle(draw, x + 5, y + 6, 35, 35, '#404848')
    rectangle(draw, x, y, 35, 35, CONCRETE_DARK, ROCK_LIGHT)
    rectangle(draw, x + 6, y + 6, 23, 23, '#28363b')
    rectangle(draw, x + 15, y + 11, 5, 13, ORANGE)


def crate_cluster(draw: ImageDraw.ImageDraw, x: float, y: float, columns: int, rows: int) -> None:
    colors = ['#8f4c31', '#3d6d83', '#6a6657']
    for row in range(rows):
        for column in range(columns):
            left = x + column * 21
            top = y + row * 17
            rectangle(draw, left + 2, top + 2, 18, 14, '#4a4840')
            rectangle(draw, left, top, 18, 14, colors[(row + column) % len(colors)], '#262f31', 1)


def main() -> None:
    image = Image.new('RGB', (WIDTH * SCALE, HEIGHT * SCALE), FOREST)
    draw = ImageDraw.Draw(image)

    polygon(draw, [(0, 0), (1024, 0), (1024, 576), (0, 576)], DIRT)
    polygon(draw, [(0, 0), (150, 0), (110, 576), (0, 576)], ROCK)
    polygon(draw, [(0, 470), (210, 510), (390, 576), (0, 576)], ROCK_LIGHT)
    polygon(draw, [(860, 0), (1024, 0), (1024, 576), (770, 576), (910, 420), (890, 190)], ROCK)
    polygon(draw, [(934, 0), (1024, 0), (1024, 576), (874, 576), (968, 412), (944, 178)], ROCK_LIGHT)

    polygon(draw, [(108, 576), (0, 576), (0, 528), (690, 62), (790, 0), (1024, 0),
                   (1024, 72), (805, 98), (690, 176)], ROAD_EDGE)
    polygon(draw, [(126, 576), (18, 576), (18, 536), (690, 88), (788, 25), (1006, 25),
                   (1006, 56), (798, 80), (690, 147)], ROAD)
    for offset in range(64, 760, 74):
        line(draw, [(576 - offset, 576), (1024 - offset * 0.46, 476)], '#d8bd74', 2)
    line(draw, [(18, 552), (685, 105), (798, 47), (1006, 47)], WHITE, 2)

    polygon(draw, [(390, 386), (544, 402), (524, 504), (370, 490)], ROAD_EDGE)
    polygon(draw, [(401, 396), (533, 409), (517, 490), (383, 477)], ROAD)
    line(draw, [(414, 431), (506, 440)], '#d8bd74', 2)

    polygon(draw, [(918, 68), (1008, 84), (988, 468), (900, 482)], WATER)
    for offset in range(0, 360, 32):
        line(draw, [(928 + offset * 0.03, 116 + offset), (980 - offset * 0.02, 128 + offset)],
             '#5b93a5', 1)
    line(draw, [(917, 72), (1009, 86), (990, 470), (894, 486)], CONCRETE_DARK, 5)

    rectangle(draw, 24, 470, 142, 78, '#506d79', BLUE_LIGHT, 3)
    rectangle(draw, 34, 480, 122, 58, '#6c8790', BLUE_LIGHT, 2)
    for x in range(44, 150, 24):
        line(draw, [(x, 486), (x - 10, 532)], BLUE, 2)

    rectangle(draw, 824, 18, 110, 102, '#5a6261', ORANGE, 3)
    rectangle(draw, 838, 30, 82, 78, '#444d50', ORANGE, 2)
    draw.ellipse((point(849, 44) + point(908, 91)), outline=ORANGE, width=4 * SCALE)
    line(draw, [(878, 46), (878, 89)], ORANGE, 2)
    line(draw, [(852, 68), (905, 68)], ORANGE, 2)

    building(draw, 160, 232, 174, 80, 'horizontal')
    building(draw, 202, 340, 132, 63, 'vertical')
    building(draw, 346, 174, 196, 88, 'horizontal')
    building(draw, 682, 176, 82, 62, 'vertical')
    building(draw, 698, 247, 82, 58, 'vertical')

    rectangle(draw, 162, 326, 190, 16, CONCRETE_DARK)
    for x in range(176, 344, 24):
        rectangle(draw, x, 319, 14, 30, CONCRETE, ROCK_LIGHT, 1)

    guard_tower(draw, 612, 184)
    guard_tower(draw, 786, 214)
    rectangle(draw, 635, 190, 164, 12, '#475054', CONCRETE_DARK)
    for x in range(646, 788, 22):
        line(draw, [(x, 192), (x + 10, 200)], ORANGE, 2)
    rectangle(draw, 646, 188, 150, 16, '#8f522d')
    for x in range(660, 790, 30):
        line(draw, [(x, 181), (x, 210)], '#d9d0b8', 2)

    crate_cluster(draw, 258, 248, 3, 2)
    crate_cluster(draw, 560, 200, 4, 2)
    crate_cluster(draw, 744, 332, 4, 2)
    crate_cluster(draw, 536, 438, 5, 2)

    for x, y in [(445, 304), (520, 330), (716, 420), (350, 112), (590, 410)]:
        draw.ellipse((point(x, y) + point(x + 18, y + 12)), fill='#262e2d')
        draw.ellipse((point(x + 2, y + 2) + point(x + 16, y + 10)), fill='#4a4941')

    for x, y, radius in [(380, 132, 12), (450, 286, 16), (624, 342, 11), (753, 94, 13)]:
        draw.ellipse(
            (point(x - radius, y - radius) + point(x + radius, y + radius)),
            fill='#2c2b28',
        )
        draw.ellipse(
            (point(x - radius + 3, y - radius + 3) + point(x + radius - 3, y + radius - 3)),
            fill=DIRT_LIGHT,
        )

    for x in range(274, 330, 12):
        for y in range(424, 466, 11):
            rectangle(draw, x, y, 7, 6, '#9d6836')
    line(draw, [(546, 112), (566, 156), (558, 172)], '#4c4a43', 3)
    line(draw, [(566, 156), (590, 166)], '#4c4a43', 3)

    image = image.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    image.save(OUTPUT, optimize=True)
    image.convert('RGB').save(UPLOAD, quality=84, optimize=True, progressive=True)
    print(OUTPUT)
    print(UPLOAD)
    print(f'upload bytes: {UPLOAD.stat().st_size}')


if __name__ == '__main__':
    main()
