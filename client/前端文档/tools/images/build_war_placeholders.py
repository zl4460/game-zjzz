#!/usr/bin/env python3
"""Build tintable placeholder sprites for the WarTest unit prefabs."""

from pathlib import Path
import json
import uuid

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[3]
PUBLIC = ROOT / 'Zjzz/assets/resources/ui/public'


def save(name: str, image: Image.Image) -> None:
    path = PUBLIC / name
    image.save(path)
    width, height = image.size
    asset_uuid = str(uuid.uuid5(uuid.NAMESPACE_URL, f'zjzz-war-public/{name}'))
    display_name = path.stem
    meta = {
        'ver': '1.0.27',
        'importer': 'image',
        'imported': False,
        'uuid': asset_uuid,
        'files': ['.json', '.png'],
        'subMetas': {
            '6c48a': {
                'importer': 'texture',
                'uuid': f'{asset_uuid}@6c48a',
                'displayName': display_name,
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
                'imported': False,
                'files': ['.json'],
                'subMetas': {},
            },
            'f9941': {
                'importer': 'sprite-frame',
                'uuid': f'{asset_uuid}@f9941',
                'displayName': display_name,
                'id': 'f9941',
                'name': 'spriteFrame',
                'userData': {
                    'trimThreshold': 1,
                    'rotated': False,
                    'offsetX': 0.5,
                    'offsetY': -0.5,
                    'trimX': 0,
                    'trimY': 0,
                    'width': width,
                    'height': height,
                    'rawWidth': width,
                    'rawHeight': height,
                    'borderTop': 0,
                    'borderBottom': 0,
                    'borderLeft': 0,
                    'borderRight': 0,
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
                    'imageUuidOrDatabaseUri': f'{asset_uuid}@6c48a',
                    'atlasUuid': '',
                    'trimType': 'none',
                },
                'ver': '1.0.12',
                'imported': False,
                'files': ['.json'],
                'subMetas': {},
            },
        },
        'userData': {
            'type': 'sprite-frame',
            'fixAlphaTransparencyArtifacts': False,
            'hasAlpha': True,
            'redirect': f'{asset_uuid}@6c48a',
        },
    }
    path.with_suffix('.png.meta').write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )


def image(width: int, height: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    canvas = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    return canvas, ImageDraw.Draw(canvas)


def build_war_placeholders() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)

    canvas, draw = image(64, 32)
    draw.ellipse((6, 10, 58, 29), fill=(0, 0, 0, 90))
    save('mech_shadow.png', canvas)

    canvas, draw = image(64, 64)
    draw.polygon(
        [(10, 18), (54, 18), (57, 44), (48, 54), (16, 54), (7, 44)],
        fill=(210, 218, 222, 255),
        outline=(120, 130, 136, 255),
    )
    draw.rectangle((17, 24, 47, 46), fill=(155, 168, 175, 255))
    save('mech_lower.png', canvas)

    canvas, draw = image(64, 64)
    draw.polygon(
        [(13, 18), (25, 8), (40, 8), (52, 18), (49, 44), (15, 44)],
        fill=(235, 238, 240, 255),
        outline=(140, 148, 153, 255),
    )
    draw.rectangle((23, 17, 41, 35), fill=(170, 180, 187, 255))
    save('mech_upper.png', canvas)

    canvas, draw = image(32, 32)
    draw.ellipse((6, 6, 26, 26), fill=(255, 255, 255, 255), outline=(178, 210, 225, 255), width=2)
    draw.ellipse((11, 11, 21, 21), fill=(210, 245, 255, 255))
    save('mech_core.png', canvas)

    canvas, draw = image(64, 32)
    draw.polygon(
        [(6, 8), (56, 11), (58, 20), (7, 24)],
        fill=(226, 232, 235, 255),
        outline=(130, 140, 146, 255),
    )
    draw.rectangle((50, 12, 62, 20), fill=(188, 198, 204, 255))
    save('mech_primary.png', canvas)

    canvas, draw = image(64, 32)
    draw.rounded_rectangle((8, 6, 52, 26), radius=4, fill=(220, 226, 230, 255), outline=(125, 135, 141, 255))
    for x in (18, 30, 42):
        draw.ellipse((x - 4, 12, x + 4, 20), fill=(160, 173, 181, 255))
    save('mech_secondary.png', canvas)

    canvas, draw = image(32, 32)
    draw.rounded_rectangle((5, 7, 27, 25), radius=4, fill=(205, 214, 220, 255), outline=(130, 140, 146, 255))
    draw.line((10, 10, 22, 22), fill=(170, 184, 192, 255), width=2)
    save('mech_aux.png', canvas)

    canvas, draw = image(64, 64)
    draw.polygon(
        [(8, 22), (30, 10), (53, 21), (49, 45), (34, 55), (13, 44)],
        fill=(225, 231, 235, 255),
        outline=(130, 140, 146, 255),
    )
    draw.ellipse((25, 24, 39, 38), fill=(170, 184, 192, 255))
    save('minion_body.png', canvas)

    canvas, draw = image(48, 16)
    draw.rounded_rectangle((4, 4, 44, 12), radius=3, fill=(210, 220, 225, 255), outline=(135, 145, 151, 255))
    save('minion_weapon.png', canvas)

    canvas, draw = image(8, 8)
    draw.rectangle((0, 0, 7, 7), fill=(255, 255, 255, 255))
    save('bar_white.png', canvas)


if __name__ == '__main__':
    build_war_placeholders()
    print(f'WarTest placeholder sprites written to {PUBLIC}')
