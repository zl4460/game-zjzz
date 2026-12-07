#!/usr/bin/env python3
"""Extract transparent object crops from the Holopix mech turnaround sheet."""

from pathlib import Path

import cv2
import numpy as np


SOURCE = Path(
    '/Users/zhuliang/Work/cocos/3d/project/装甲战争/'
    'client/前端文档/holopix_sessions/main_mech_master_sheet.png'
)
OUTPUT = SOURCE.with_name('main_mech_parts')


def extract() -> None:
    image = cv2.imread(str(SOURCE), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise RuntimeError(f'无法读取 {SOURCE}')
    alpha = image[:, :, 3]
    mask = (alpha > 240).astype(np.uint8)
    count, _, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    components = [
        tuple(int(value) for value in stats[index])
        for index in range(1, count)
        if stats[index, cv2.CC_STAT_AREA] > 1000
    ]
    components.sort(key=lambda item: item[4], reverse=True)
    if len(components) != 7:
        raise RuntimeError(f'预期 7 个透明对象，实际 {len(components)}')

    x, y, width, height, _ = components[0]
    crops = {'assembled': (x, y, width, height)}
    labels = ['lower', 'upper', 'auxiliary', 'primary', 'core', 'secondary']
    for label, component in zip(labels, components[1:]):
        x, y, width, height, _ = component
        crops[label] = (x, y, width, height)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, (x, y, width, height) in crops.items():
        margin = 24
        left = max(0, x - margin)
        top = max(0, y - margin)
        right = min(image.shape[1], x + width + margin)
        bottom = min(image.shape[0], y + height + margin)
        cv2.imwrite(str(OUTPUT / f'{name}.png'), image[top:bottom, left:right])
        print(name, (right - left, bottom - top))


if __name__ == '__main__':
    extract()
