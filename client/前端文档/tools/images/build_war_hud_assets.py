#!/usr/bin/env python3
"""Build deterministic steel-and-cyan HUD sprites for the WarTest prefabs."""

from __future__ import annotations

import json
import math
import uuid
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


SCRIPT_PATH = Path(__file__).resolve()
CLIENT_ROOT = SCRIPT_PATH.parents[3]
PUBLIC_ROOT = CLIENT_ROOT / 'Zjzz/assets/resources/ui/public'
UUID_NAMESPACE = uuid.UUID('7f4a9456-5e83-4a42-9947-8a7ab67e342f')
SUPERSAMPLE = 4

ACCENTS = {
    'cyan': ((37, 171, 220), (93, 224, 255), (18, 77, 112)),
    'steel': ((91, 114, 129), (195, 220, 232), (43, 57, 68)),
    'amber': ((211, 124, 23), (255, 196, 62), (117, 58, 10)),
    'red': ((183, 47, 32), (255, 112, 62), (92, 26, 21)),
}


def scaled_box(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    canvas = Image.new('RGBA', (width * SUPERSAMPLE, height * SUPERSAMPLE), (0, 0, 0, 0))
    return canvas, ImageDraw.Draw(canvas)


def vertical_gradient(
    size: tuple[int, int],
    top: tuple[int, int, int, int],
    bottom: tuple[int, int, int, int],
) -> Image.Image:
    image = Image.new('RGBA', size)
    draw = ImageDraw.Draw(image)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        color = tuple(round(top[index] * (1 - t) + bottom[index] * t) for index in range(4))
        draw.line((0, y, size[0], y), fill=color)
    return image


def tinted_gradient(
    size: tuple[int, int],
    accent: tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]],
    *,
    strong: bool,
) -> Image.Image:
    dark, bright, shadow = accent
    amount = 0.64 if strong else 0.34

    def mix(base: tuple[int, int, int], target: tuple[int, int, int], weight: float) -> tuple[int, int, int, int]:
        return (
            round(base[0] * (1 - weight) + target[0] * weight),
            round(base[1] * (1 - weight) + target[1] * weight),
            round(base[2] * (1 - weight) + target[2] * weight),
            255,
        )

    top = mix((31, 48, 61), bright, amount * 0.32)
    bottom = mix((13, 23, 33), shadow, amount * 0.46)
    image = vertical_gradient(size, top, bottom)
    draw = ImageDraw.Draw(image)
    draw.ellipse(
        (
            -size[0] * 0.18,
            -size[1] * 0.68,
            size[0] * 0.92,
            size[1] * 0.45,
        ),
        fill=(*bright, round(38 + amount * 22)),
    )
    return image


def mask_from_draw(size: tuple[int, int], painter) -> Image.Image:
    mask = Image.new('L', size, 0)
    painter(ImageDraw.Draw(mask))
    return mask


def beveled_plate(width: int, height: int, cut: int) -> list[tuple[int, int]]:
    return [
        (cut, 0),
        (width - cut, 0),
        (width, cut),
        (width, height - cut),
        (width - cut, height),
        (cut, height),
        (0, height - cut),
        (0, cut),
    ]


def draw_panel(name: str, accent_name: str, *, result: bool = False) -> Image.Image:
    width, height = (256, 144)
    canvas, draw = scaled_box(width, height)
    size = canvas.size
    accent = ACCENTS[accent_name]
    outline = (86, 110, 124, 255) if not result else (149, 87, 69, 255)
    points = beveled_plate(*size, cut=12 * SUPERSAMPLE)

    shadow = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon(
        [(x + 2 * SUPERSAMPLE, y + 5 * SUPERSAMPLE) for x, y in points],
        fill=(0, 0, 0, 118),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4 * SUPERSAMPLE)))

    mask = mask_from_draw(
        size,
        lambda painter: painter.polygon(points, fill=255),
    )
    plate = tinted_gradient(
        size,
        accent,
        strong=result,
    )
    canvas.alpha_composite(Image.composite(plate, Image.new('RGBA', size), mask))

    draw = ImageDraw.Draw(canvas)
    draw.polygon(points, outline=outline, width=2 * SUPERSAMPLE)
    inset = 5 * SUPERSAMPLE
    inner = [
        (inset + 8 * SUPERSAMPLE, inset),
        (width * SUPERSAMPLE - inset - 8 * SUPERSAMPLE, inset),
        (width * SUPERSAMPLE - inset, inset + 8 * SUPERSAMPLE),
        (width * SUPERSAMPLE - inset, height * SUPERSAMPLE - inset - 8 * SUPERSAMPLE),
        (width * SUPERSAMPLE - inset - 8 * SUPERSAMPLE, height * SUPERSAMPLE - inset),
        (inset + 8 * SUPERSAMPLE, height * SUPERSAMPLE - inset),
        (inset, height * SUPERSAMPLE - inset - 8 * SUPERSAMPLE),
        (inset, inset + 8 * SUPERSAMPLE),
    ]
    draw.polygon(inner, outline=(*accent[1], 118), width=1 * SUPERSAMPLE)

    for x in range(18, width - 18, 13):
        draw.line(
            (
                x * SUPERSAMPLE,
                24 * SUPERSAMPLE,
                (x + 54) * SUPERSAMPLE,
                (height - 24) * SUPERSAMPLE,
            ),
            fill=(132, 169, 186, 12),
            width=1 * SUPERSAMPLE,
        )

    draw.rounded_rectangle(
        (
            9 * SUPERSAMPLE,
            9 * SUPERSAMPLE,
            19 * SUPERSAMPLE,
            21 * SUPERSAMPLE,
        ),
        radius=2 * SUPERSAMPLE,
        fill=(*accent[1], 245),
    )
    draw.line(
        (
            28 * SUPERSAMPLE,
            15 * SUPERSAMPLE,
            (width - 26) * SUPERSAMPLE,
            15 * SUPERSAMPLE,
        ),
        fill=(*accent[1], 98),
        width=1 * SUPERSAMPLE,
    )
    draw.line(
        (
            28 * SUPERSAMPLE,
            (height - 18) * SUPERSAMPLE,
            (width - 44) * SUPERSAMPLE,
            (height - 18) * SUPERSAMPLE,
        ),
        fill=(*accent[0], 95),
        width=1 * SUPERSAMPLE,
    )
    for x, y in (
        (17, 17),
        (width - 17, 17),
        (17, height - 17),
        (width - 17, height - 17),
    ):
        draw.ellipse(
            (
                (x - 2) * SUPERSAMPLE,
                (y - 2) * SUPERSAMPLE,
                (x + 2) * SUPERSAMPLE,
                (y + 2) * SUPERSAMPLE,
            ),
            fill=(164, 198, 210, 168),
        )

    return canvas.resize((width, height), Image.Resampling.LANCZOS)


def draw_button(name: str, accent_name: str) -> Image.Image:
    size_px = 128
    canvas, draw = scaled_box(size_px, size_px)
    size = canvas.size
    side = size_px * SUPERSAMPLE
    accent = ACCENTS[accent_name]
    points = beveled_plate(side, side, cut=18 * SUPERSAMPLE)

    shadow = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        (
            12 * SUPERSAMPLE,
            18 * SUPERSAMPLE,
            (size_px - 12) * SUPERSAMPLE,
            (size_px + 2) * SUPERSAMPLE,
        ),
        fill=(0, 0, 0, 125),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(5 * SUPERSAMPLE)))

    mask = mask_from_draw(size, lambda painter: painter.polygon(points, fill=255))
    canvas.alpha_composite(
        Image.composite(tinted_gradient(size, accent, strong=True), Image.new('RGBA', size), mask)
    )
    draw = ImageDraw.Draw(canvas)
    draw.polygon(points, outline=(*accent[1], 220), width=2 * SUPERSAMPLE)
    draw.polygon(
        [
            (25 * SUPERSAMPLE, 13 * SUPERSAMPLE),
            (103 * SUPERSAMPLE, 13 * SUPERSAMPLE),
            (115 * SUPERSAMPLE, 25 * SUPERSAMPLE),
            (115 * SUPERSAMPLE, 103 * SUPERSAMPLE),
            (103 * SUPERSAMPLE, 115 * SUPERSAMPLE),
            (25 * SUPERSAMPLE, 115 * SUPERSAMPLE),
            (13 * SUPERSAMPLE, 103 * SUPERSAMPLE),
            (13 * SUPERSAMPLE, 25 * SUPERSAMPLE),
        ],
        outline=(215, 238, 247, 92),
        width=2 * SUPERSAMPLE,
    )
    draw.ellipse(
        (
            21 * SUPERSAMPLE,
            18 * SUPERSAMPLE,
            107 * SUPERSAMPLE,
            102 * SUPERSAMPLE,
        ),
        outline=(*accent[1], 78),
        width=2 * SUPERSAMPLE,
    )
    draw.arc(
        (
            27 * SUPERSAMPLE,
            22 * SUPERSAMPLE,
            101 * SUPERSAMPLE,
            95 * SUPERSAMPLE,
        ),
        204,
        333,
        fill=(236, 250, 255, 142),
        width=2 * SUPERSAMPLE,
    )
    draw.ellipse(
        (
            55 * SUPERSAMPLE,
            10 * SUPERSAMPLE,
            73 * SUPERSAMPLE,
            18 * SUPERSAMPLE,
        ),
        fill=(*accent[1], 230),
    )
    return canvas.resize((size_px, size_px), Image.Resampling.LANCZOS)


def draw_joystick_base() -> Image.Image:
    size_px = 224
    canvas, _ = scaled_box(size_px, size_px)
    size = canvas.size
    center = size_px * SUPERSAMPLE / 2

    shadow = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        (18 * SUPERSAMPLE, 27 * SUPERSAMPLE, 206 * SUPERSAMPLE, 218 * SUPERSAMPLE),
        fill=(0, 0, 0, 128),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(6 * SUPERSAMPLE)))

    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse(
        (20 * SUPERSAMPLE, 20 * SUPERSAMPLE, 204 * SUPERSAMPLE, 204 * SUPERSAMPLE),
        fill=255,
    )
    canvas.alpha_composite(
        Image.composite(
            tinted_gradient(size, ACCENTS['cyan'], strong=False),
            Image.new('RGBA', size),
            mask,
        )
    )
    draw = ImageDraw.Draw(canvas)
    for inset, alpha, width in ((20, 220, 2), (32, 132, 1), (88, 96, 1), (104, 70, 2)):
        draw.ellipse(
            (
                inset * SUPERSAMPLE,
                inset * SUPERSAMPLE,
                (size_px - inset) * SUPERSAMPLE,
                (size_px - inset) * SUPERSAMPLE,
            ),
            outline=(*ACCENTS['cyan'][1], alpha),
            width=width * SUPERSAMPLE,
        )
    for angle in (0, 90, 180, 270):
        radians = math.radians(angle)
        x1 = center + math.cos(radians) * 41 * SUPERSAMPLE
        y1 = center + math.sin(radians) * 41 * SUPERSAMPLE
        x2 = center + math.cos(radians) * 54 * SUPERSAMPLE
        y2 = center + math.sin(radians) * 54 * SUPERSAMPLE
        draw.line((x1, y1, x2, y2), fill=(*ACCENTS['cyan'][1], 164), width=2 * SUPERSAMPLE)
    draw.ellipse(
        (
            45 * SUPERSAMPLE,
            43 * SUPERSAMPLE,
            179 * SUPERSAMPLE,
            177 * SUPERSAMPLE,
        ),
        fill=(9, 27, 38, 120),
        outline=(178, 224, 240, 114),
        width=2 * SUPERSAMPLE,
    )
    return canvas.resize((size_px, size_px), Image.Resampling.LANCZOS)


def draw_joystick_thumb() -> Image.Image:
    size_px = 96
    canvas, _ = scaled_box(size_px, size_px)
    size = canvas.size
    shadow = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        (12 * SUPERSAMPLE, 18 * SUPERSAMPLE, 84 * SUPERSAMPLE, 92 * SUPERSAMPLE),
        fill=(0, 0, 0, 120),
    )
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4 * SUPERSAMPLE)))
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse(
        (10 * SUPERSAMPLE, 8 * SUPERSAMPLE, 86 * SUPERSAMPLE, 84 * SUPERSAMPLE),
        fill=255,
    )
    canvas.alpha_composite(
        Image.composite(
            tinted_gradient(size, ACCENTS['cyan'], strong=True),
            Image.new('RGBA', size),
            mask,
        )
    )
    draw = ImageDraw.Draw(canvas)
    draw.ellipse(
        (10 * SUPERSAMPLE, 8 * SUPERSAMPLE, 86 * SUPERSAMPLE, 84 * SUPERSAMPLE),
        outline=(196, 242, 255, 228),
        width=2 * SUPERSAMPLE,
    )
    draw.ellipse(
        (25 * SUPERSAMPLE, 23 * SUPERSAMPLE, 71 * SUPERSAMPLE, 69 * SUPERSAMPLE),
        fill=(10, 38, 54, 180),
        outline=(*ACCENTS['cyan'][1], 180),
        width=2 * SUPERSAMPLE,
    )
    draw.arc(
        (31 * SUPERSAMPLE, 29 * SUPERSAMPLE, 65 * SUPERSAMPLE, 63 * SUPERSAMPLE),
        205,
        330,
        fill=(240, 253, 255, 190),
        width=2 * SUPERSAMPLE,
    )
    return canvas.resize((size_px, size_px), Image.Resampling.LANCZOS)


def draw_fx_glow() -> Image.Image:
    size_px = 64
    canvas = Image.new('RGBA', (size_px, size_px), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    center = size_px / 2
    for radius in range(30, 0, -1):
        t = radius / 30
        alpha = round(210 * (1 - t) ** 1.8)
        color = (
            255,
            round(238 + 17 * (1 - t)),
            round(215 + 40 * (1 - t)),
            alpha,
        )
        draw.ellipse(
            (center - radius, center - radius, center + radius, center + radius),
            fill=color,
        )
    draw.ellipse((24, 24, 40, 40), fill=(255, 255, 255, 225))
    draw.ellipse((8, 8, 56, 56), outline=(255, 248, 226, 80), width=1)
    return canvas


def metadata(name: str, width: int, height: int, border: int) -> dict:
    asset_uuid = str(uuid.uuid5(UUID_NAMESPACE, f'asset:{name}'))
    texture_uuid = f'{asset_uuid}@6c48a'
    frame_uuid = f'{asset_uuid}@f9941'
    return {
        'ver': '1.0.27',
        'importer': 'image',
        'imported': True,
        'uuid': asset_uuid,
        'files': ['.json', '.png'],
        'subMetas': {
            '6c48a': {
                'importer': 'texture',
                'uuid': texture_uuid,
                'displayName': name,
                'id': '6c48a',
                'name': 'texture',
                'userData': {
                    'wrapModeS': 'clamp-to-edge',
                    'wrapModeT': 'clamp-to-edge',
                    'minfilter': 'linear',
                    'magfilter': 'linear',
                    'mipfilter': 'none',
                    'anisotropy': 0,
                    'isUuid': True,
                    'imageUuidOrDatabaseUri': asset_uuid,
                    'visible': False,
                },
                'ver': '1.0.22',
                'imported': True,
                'files': ['.json'],
                'subMetas': {},
            },
            'f9941': {
                'importer': 'sprite-frame',
                'uuid': frame_uuid,
                'displayName': name,
                'id': 'f9941',
                'name': 'spriteFrame',
                'userData': {
                    'trimThreshold': 1,
                    'rotated': False,
                    'offsetX': 0,
                    'offsetY': 0,
                    'trimX': 0,
                    'trimY': 0,
                    'width': width,
                    'height': height,
                    'rawWidth': width,
                    'rawHeight': height,
                    'borderTop': border,
                    'borderBottom': border,
                    'borderLeft': border,
                    'borderRight': border,
                    'packable': True,
                    'pixelsToUnit': 100,
                    'pivotX': 0.5,
                    'pivotY': 0.5,
                    'meshType': 0,
                    'vertices': {
                        'rawPosition': [
                            -width / 2, -height / 2, 0,
                            width / 2, -height / 2, 0,
                            -width / 2, height / 2, 0,
                            width / 2, height / 2, 0,
                        ],
                        'indexes': [0, 1, 2, 2, 1, 3],
                        'uv': [0, height, width, height, 0, 0, width, 0],
                        'nuv': [0, 0, 1, 0, 0, 1, 1, 1],
                        'minPos': [-width / 2, -height / 2, 0],
                        'maxPos': [width / 2, height / 2, 0],
                    },
                    'isUuid': True,
                    'imageUuidOrDatabaseUri': texture_uuid,
                    'atlasUuid': '',
                    'trimType': 'none',
                },
                'ver': '1.0.12',
                'imported': True,
                'files': ['.json'],
                'subMetas': {},
            },
        },
        'userData': {
            'type': 'sprite-frame',
            'fixAlphaTransparencyArtifacts': False,
            'hasAlpha': True,
            'redirect': texture_uuid,
        },
    }


def save(image: Image.Image, name: str, *, border: int) -> None:
    PUBLIC_ROOT.mkdir(parents=True, exist_ok=True)
    image.save(PUBLIC_ROOT / f'{name}.png', optimize=True)
    meta_path = PUBLIC_ROOT / f'{name}.png.meta'
    meta = metadata(name, image.width, image.height, border)
    if meta_path.exists():
        existing = json.loads(meta_path.read_text(encoding='utf-8'))
        meta['uuid'] = existing['uuid']
        for sub_id in ('6c48a', 'f9941'):
            meta['subMetas'][sub_id]['uuid'] = existing['subMetas'][sub_id]['uuid']
        meta['subMetas']['6c48a']['userData']['imageUuidOrDatabaseUri'] = existing['uuid']
        meta['subMetas']['f9941']['userData']['imageUuidOrDatabaseUri'] = (
            existing['subMetas']['6c48a']['uuid']
        )
        meta['userData']['redirect'] = existing['subMetas']['6c48a']['uuid']
    meta_path.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def build() -> None:
    save(draw_panel('panel_dark', 'cyan'), 'panel_dark', border=40)
    save(draw_panel('panel_alert', 'red', result=True), 'panel_alert', border=40)
    save(draw_button('button_dark', 'steel'), 'button_dark', border=24)
    save(draw_button('button_blue', 'cyan'), 'button_blue', border=24)
    save(draw_button('button_amber', 'amber'), 'button_amber', border=24)
    save(draw_button('button_coral', 'red'), 'button_coral', border=24)
    save(draw_joystick_base(), 'joystick_base', border=0)
    save(draw_joystick_thumb(), 'joystick_thumb', border=0)
    save(draw_fx_glow(), 'fx_glow', border=0)
    print(f'WarTest HUD assets written to {PUBLIC_ROOT}')


if __name__ == '__main__':
    build()
