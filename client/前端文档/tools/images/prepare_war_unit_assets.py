#!/usr/bin/env python3
"""Prepare transparent, game-sized WarTest unit sprites and Cocos metadata."""

from __future__ import annotations

import json
import uuid
from pathlib import Path

from PIL import Image


SCRIPT_PATH = Path(__file__).resolve()
DOC_ROOT = SCRIPT_PATH.parents[2]
CLIENT_ROOT = SCRIPT_PATH.parents[3]
HOLOPIX_ROOT = DOC_ROOT / 'holopix_sessions'
ASSET_ROOT = CLIENT_ROOT / 'Zjzz/assets/resources/ui/public'
UUID_NAMESPACE = uuid.UUID('1e3dcf4c-8a05-4fd0-9f24-c5ab090811a8')
MAIN_SIZE = 128
MINION_SIZE = 64

MAIN_PARTS = (
    ('lower', 'aligned_lower.png', 'mech_lower.png'),
    ('upper', 'aligned_upper.png', 'mech_upper.png'),
    ('core', 'aligned_core.png', 'mech_core.png'),
    ('primary', 'aligned_primary.png', 'mech_primary.png'),
    ('secondary', 'aligned_secondary.png', 'mech_secondary.png'),
    ('aux', 'aligned_auxiliary.png', 'mech_aux.png'),
)

MINIONS = (
    ('melee', 'melee.png', 'minion_melee.png'),
    ('ranged', 'ranged.png', 'minion_ranged.png'),
    ('tank', 'heavy.png', 'minion_tank.png'),
)


def fit_transparent(
    source: Image.Image,
    size: tuple[int, int],
    *,
    crop_alpha: bool,
    margin: int = 1,
) -> Image.Image:
    image = source.convert('RGBA')
    if crop_alpha:
        bounds = image.getchannel('A').getbbox()
        if bounds is None:
            raise ValueError('图片没有可见像素')
        image = image.crop(bounds)

    max_width = size[0] - margin * 2
    max_height = size[1] - margin * 2
    scale = min(max_width / image.width, max_height / image.height)
    width = max(1, round(image.width * scale))
    height = max(1, round(image.height * scale))
    resized = image.resize((width, height), Image.Resampling.LANCZOS)

    output = Image.new('RGBA', size, (0, 0, 0, 0))
    left = (size[0] - width) // 2
    top = size[1] - margin - height if crop_alpha else (size[1] - height) // 2
    output.alpha_composite(resized, (left, top))
    return output


def make_enemy_variant(image: Image.Image) -> Image.Image:
    """Recolor blue armour plates to enemy red while retaining grey and orange."""
    output = image.copy()
    pixels = output.load()
    for y in range(output.height):
        for x in range(output.width):
            red, green, blue, alpha = pixels[x, y]
            if alpha and blue > red + 10 and blue > green + 4:
                pixels[x, y] = (blue, round(green * 0.72), red, alpha)
    return output


def sprite_meta(name: str, width: int = 64, height: int = 64) -> dict:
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


def save_sprite(
    image: Image.Image,
    name: str,
    *,
    generate_meta: bool,
) -> None:
    ASSET_ROOT.mkdir(parents=True, exist_ok=True)
    image.save(ASSET_ROOT / f'{name}.png', optimize=True)
    if generate_meta:
        meta = sprite_meta(name, image.width, image.height)
        meta_path = ASSET_ROOT / f'{name}.png.meta'
        if meta_path.exists():
            existing = json.loads(meta_path.read_text(encoding='utf-8'))
            meta['uuid'] = existing['uuid']
            meta['subMetas']['6c48a']['uuid'] = existing['subMetas']['6c48a']['uuid']
            meta['subMetas']['f9941']['uuid'] = existing['subMetas']['f9941']['uuid']
            meta['subMetas']['6c48a']['userData']['imageUuidOrDatabaseUri'] = existing['uuid']
            meta['subMetas']['f9941']['userData']['imageUuidOrDatabaseUri'] = (
                existing['subMetas']['6c48a']['uuid']
            )
            meta['userData']['redirect'] = existing['subMetas']['6c48a']['uuid']
        meta_path.write_text(
            json.dumps(meta, ensure_ascii=False, indent=2) + '\n',
            encoding='utf-8',
        )


def prepare() -> None:
    main_root = HOLOPIX_ROOT / 'main_mech_parts'
    minion_root = HOLOPIX_ROOT / 'minion_parts'

    for _, source_name, output_name in MAIN_PARTS:
        source = Image.open(main_root / source_name)
        player = fit_transparent(source, (MAIN_SIZE, MAIN_SIZE), crop_alpha=False)
        enemy = make_enemy_variant(player)
        save_sprite(player, output_name.removesuffix('.png'), generate_meta=True)
        enemy_name = output_name.removesuffix('.png') + '_enemy'
        save_sprite(enemy, enemy_name, generate_meta=True)

    for _, source_name, output_name in MINIONS:
        source = Image.open(minion_root / source_name)
        player = fit_transparent(source, (MINION_SIZE, MINION_SIZE), crop_alpha=True)
        enemy = make_enemy_variant(player)
        output_stem = output_name.removesuffix('.png')
        save_sprite(player, output_stem, generate_meta=True)
        save_sprite(enemy, f'{output_stem}_enemy', generate_meta=True)

    print(f'WarTest 单位资源已写入 {ASSET_ROOT}')
    print(f'生成敌方模块 {len(MAIN_PARTS)} 个、小兵阵营版本 {len(MINIONS) * 2} 个')


if __name__ == '__main__':
    prepare()
