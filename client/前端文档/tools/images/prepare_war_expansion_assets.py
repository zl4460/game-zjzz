#!/usr/bin/env python3
"""Prepare four minion types, elite boss and projectile FX sprites from Holopix."""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from prepare_war_unit_assets import (
    fit_transparent,
    make_enemy_variant,
    save_sprite,
)

SCRIPT_PATH = Path(__file__).resolve()
DOC_ROOT = SCRIPT_PATH.parents[2]
HOLOPIX_ROOT = DOC_ROOT / 'holopix_sessions'

MINION_SIZE = (64, 64)
BOSS_SIZE = (192, 192)
FX_SIZE = (128, 64)
FX_SOURCE_TILT_DEGREES = -21.0


def remove_white_background(source: Path) -> Image.Image:
    color = cv2.imread(str(source), cv2.IMREAD_COLOR)
    if color is None:
        raise RuntimeError(f'无法读取 {source}')
    white = np.all(color > 245, axis=2).astype(np.uint8)
    mask = np.zeros((white.shape[0] + 2, white.shape[1] + 2), np.uint8)
    for x in range(white.shape[1]):
        if white[0, x] and not mask[1, x + 1]:
            cv2.floodFill(white, mask, (x, 0), 2)
        if white[-1, x] and not mask[1, x + 1]:
            cv2.floodFill(white, mask, (x, white.shape[0] - 1), 2)
    for y in range(white.shape[0]):
        if white[y, 0] and not mask[y + 1, 1]:
            cv2.floodFill(white, mask, (0, y), 2)
        if white[y, -1] and not mask[y + 1, -2]:
            cv2.floodFill(white, mask, (white.shape[1] - 1, y), 2)

    alpha = np.where(white == 2, 0, 255).astype(np.uint8)
    rgba = cv2.cvtColor(color, cv2.COLOR_BGR2BGRA)
    rgba[:, :, 3] = alpha
    return Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA), 'RGBA')


def crop_alpha(image: Image.Image, margin: int = 8) -> Image.Image:
    bounds = image.getchannel('A').getbbox()
    if bounds is None:
        raise ValueError('切图区域没有可见像素')
    left, top, right, bottom = bounds
    return image.crop((
        max(0, left - margin),
        max(0, top - margin),
        min(image.width, right + margin),
        min(image.height, bottom + margin),
    ))


def align_fx_to_right(image: Image.Image) -> Image.Image:
    """Normalize directional projectile art from up-right to exact right."""
    rotated = image.rotate(
        FX_SOURCE_TILT_DEGREES,
        resample=Image.Resampling.BICUBIC,
        expand=True,
    )
    return crop_alpha(rotated, margin=2)


def prepare_minions() -> None:
    sheet = remove_white_background(HOLOPIX_ROOT / 'minion_roster_v3.png')
    names = ('assault', 'cannon', 'missile', 'laser')
    cell_width = sheet.width // len(names)
    for index, name in enumerate(names):
        cell = sheet.crop((
            index * cell_width,
            0,
            (index + 1) * cell_width,
            sheet.height,
        ))
        crop = crop_alpha(cell)
        player = fit_transparent(crop, MINION_SIZE, crop_alpha=True)
        enemy = make_enemy_variant(player)
        save_sprite(player, f'minion_{name}', generate_meta=True)
        save_sprite(enemy, f'minion_{name}_enemy', generate_meta=True)
    print('四兵种玩家/敌方 SpriteFrame 已生成')


def prepare_boss() -> None:
    source = remove_white_background(HOLOPIX_ROOT / 'boss_elite_v1.png')
    source = crop_alpha(source)
    output = fit_transparent(source, BOSS_SIZE, crop_alpha=True)
    save_sprite(output, 'boss_elite', generate_meta=True)
    print('独立精英 Boss SpriteFrame 已生成')


def prepare_fx() -> None:
    sheet = Image.open(HOLOPIX_ROOT / 'projectile_fx_sheet_v1.png').convert('RGBA')
    names = ('bullet', 'shell', 'missile', 'laser', 'energy', 'flame')
    columns = 3
    rows = 2
    cell_width = sheet.width // columns
    cell_height = sheet.height // rows
    for index, name in enumerate(names):
        column = index % columns
        row = index // columns
        cell = sheet.crop((
            column * cell_width,
            row * cell_height,
            (column + 1) * cell_width,
            (row + 1) * cell_height,
        ))
        crop = align_fx_to_right(crop_alpha(cell, margin=18))
        player = fit_transparent(crop, FX_SIZE, crop_alpha=True, margin=2)
        enemy = make_enemy_variant(player)
        save_sprite(player, f'fx_{name}', generate_meta=True)
        save_sprite(enemy, f'fx_{name}_enemy', generate_meta=True)
    print('六种弹道玩家/敌方 SpriteFrame 已生成')


def prepare_hit_fx() -> None:
    sheet = Image.open(HOLOPIX_ROOT / 'hit_fx_sheet_v1.png').convert('RGBA')
    names = ('bullet', 'shell', 'missile', 'laser', 'energy', 'flame')
    columns = 3
    rows = 2
    cell_width = sheet.width // columns
    cell_height = sheet.height // rows
    for index, name in enumerate(names):
        column = index % columns
        row = index // columns
        cell = sheet.crop((
            column * cell_width,
            row * cell_height,
            (column + 1) * cell_width,
            (row + 1) * cell_height,
        ))
        crop = crop_alpha(cell, margin=22)
        player = fit_transparent(crop, FX_SIZE, crop_alpha=True, margin=2)
        enemy = make_enemy_variant(player)
        save_sprite(player, f'hitfx_{name}', generate_meta=True)
        save_sprite(enemy, f'hitfx_{name}_enemy', generate_meta=True)
    print('六种命中特效玩家/敌方 SpriteFrame 已生成')


def main() -> None:
    prepare_minions()
    prepare_boss()
    prepare_fx()
    prepare_hit_fx()


if __name__ == '__main__':
    sys.exit(main())
