#!/usr/bin/env python3
"""Remove the white sheet background and crop three tracked minion mechs."""

from pathlib import Path

import cv2
import numpy as np


SOURCE = Path(
    '/Users/zhuliang/Work/cocos/3d/project/装甲战争/'
    'client/前端文档/holopix_sessions/minion_templates_v2.png'
)
OUTPUT = SOURCE.with_name('minion_parts')


def extract() -> None:
    image = cv2.imread(str(SOURCE), cv2.IMREAD_COLOR)
    if image is None:
        raise RuntimeError(f'无法读取 {SOURCE}')
    white = np.all(image > 245, axis=2).astype(np.uint8)
    background = np.zeros((white.shape[0] + 2, white.shape[1] + 2), np.uint8)
    for x in range(white.shape[1]):
        if white[0, x] and not background[1, x + 1]:
            cv2.floodFill(white, background, (x, 0), 2)
        if white[-1, x] and not background[1, -1 + x + 1]:
            cv2.floodFill(white, background, (x, white.shape[0] - 1), 2)
    for y in range(white.shape[0]):
        if white[y, 0] and not background[y + 1, 1]:
            cv2.floodFill(white, background, (0, y), 2)
        if white[y, -1] and not background[y + 1, -2]:
            cv2.floodFill(white, background, (white.shape[1] - 1, y), 2)

    alpha = np.where(white == 2, 0, 255).astype(np.uint8)
    foreground = (alpha > 0).astype(np.uint8)
    count, _, stats, _ = cv2.connectedComponentsWithStats(foreground, 8)
    components = [
        tuple(int(value) for value in stats[index])
        for index in range(1, count)
        if stats[index, cv2.CC_STAT_AREA] > 5000
    ]
    components.sort(key=lambda item: item[0])
    if len(components) != 3:
        raise RuntimeError(f'预期 3 个小兵，实际 {len(components)}')

    rgba = cv2.cvtColor(image, cv2.COLOR_BGR2BGRA)
    rgba[:, :, 3] = alpha
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for label, (x, y, width, height, _) in zip(
        ('melee', 'ranged', 'heavy'),
        components,
    ):
        margin = 20
        left = max(0, x - margin)
        top = max(0, y - margin)
        right = min(rgba.shape[1], x + width + margin)
        bottom = min(rgba.shape[0], y + height + margin)
        cv2.imwrite(str(OUTPUT / f'{label}.png'), rgba[top:bottom, left:right])
        print(label, (right - left, bottom - top))


if __name__ == '__main__':
    extract()
