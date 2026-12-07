#!/usr/bin/env python3
"""Render compiled collision, marker and route data over the P0 map."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def world_to_pixel(
    point: dict[str, float],
    world: dict[str, float],
    width: int,
    height: int,
) -> tuple[float, float]:
    return (
        (point['x'] - world['minX']) / world['width'] * width,
        (world['maxY'] - point['y']) / world['height'] * height,
    )


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit(
            'usage: render_nav_overlay.py <runtime-map-json> <ground-image> <out>',
        )
    runtime_path = Path(sys.argv[1]).resolve()
    ground_path = Path(sys.argv[2]).resolve()
    output_path = Path(sys.argv[3]).resolve()
    data = json.loads(runtime_path.read_text(encoding='utf-8'))
    width, height = 1334, 750
    base = Image.open(ground_path).convert('RGB').resize(
        (width, height),
        Image.Resampling.LANCZOS,
    )
    overlay = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    world = data['world']
    font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 13)

    for area in data['terrainAreas']:
        points = [
            world_to_pixel(point, world, width, height)
            for point in area['points']
        ]
        color = (232, 176, 82, 26) if area['type'] != 'road' else (72, 180, 220, 28)
        draw.polygon(points, fill=color)

    collision_elements = [
        element for element in data['elements'] if element['collision']
    ]
    for obstacle in collision_elements:
        center = world_to_pixel(obstacle, world, width, height)
        half_width = obstacle['width'] / world['width'] * width / 2
        half_height = obstacle['height'] / world['height'] * height / 2
        box = (
            center[0] - half_width,
            center[1] - half_height,
            center[0] + half_width,
            center[1] + half_height,
        )
        draw.rectangle(box, fill=(238, 75, 84, 52), outline=(255, 93, 102, 220), width=2)
        draw.text(
            (box[0] + 4, box[1] + 3),
            obstacle['name'],
            font=font,
            fill=(255, 225, 225, 240),
        )

    for route in data['routes'].values():
        points = [
            world_to_pixel(point, world, width, height)
            for point in route['points']
        ]
        draw.line(points, fill=(105, 232, 153, 220), width=2)

    for marker in data['markers'].values():
        point = world_to_pixel(marker, world, width, height)
        if marker['width'] > 0 and marker['height'] > 0:
            half_width = marker['width'] / world['width'] * width / 2
            half_height = marker['height'] / world['height'] * height / 2
            draw.rectangle((
                point[0] - half_width,
                point[1] - half_height,
                point[0] + half_width,
                point[1] + half_height,
            ), outline=(103, 189, 255, 240), width=2)
        draw.ellipse((
            point[0] - 5,
            point[1] - 5,
            point[0] + 5,
            point[1] + 5,
        ), fill=(80, 172, 242, 245), outline=(230, 247, 255, 255), width=1)
        draw.text(
            (point[0] + 7, point[1] - 17),
            marker['name'],
            font=font,
            fill=(215, 241, 255, 245),
        )

    Image.alpha_composite(base.convert('RGBA'), overlay).convert('RGB').save(
        output_path,
        optimize=True,
    )
    print(output_path)


if __name__ == '__main__':
    main()
