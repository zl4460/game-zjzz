#!/usr/bin/env python3
"""Verify directional projectile source art faces exact right before runtime rotation."""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image


SCRIPT_PATH = Path(__file__).resolve()
ASSET_ROOT = SCRIPT_PATH.parents[3] / "Zjzz/assets/resources/ui/bullet"
MAX_ALLOWED_TILT_DEGREES = 3.0


def principal_angle_degrees(image: Image.Image) -> float:
    alpha = np.asarray(image.convert("RGBA"))[:, :, 3].astype(float)
    y, x = np.nonzero(alpha > 8)
    weights = alpha[y, x]
    center_x = (x * weights).sum() / weights.sum()
    center_y = (y * weights).sum() / weights.sum()
    covariance = np.cov(
        np.stack([x - center_x, y - center_y]),
        aweights=weights,
    )
    values, vectors = np.linalg.eigh(covariance)
    direction = vectors[:, np.argmax(values)]
    if direction[0] < 0:
        direction = -direction
    return math.degrees(math.atan2(-direction[1], direction[0]))


def main() -> None:
    assets = sorted(ASSET_ROOT.glob("*_enemy[01]_0.png"))
    assert len(assets) == 12, f"预期 12 张阵营飞行弹素材，实际 {len(assets)}"

    for asset in assets:
        angle = principal_angle_degrees(Image.open(asset))
        assert abs(angle) <= MAX_ALLOWED_TILT_DEGREES, (
            f"{asset.name} 主方向 {angle:.2f}°，应朝正右且偏差不超过 "
            f"{MAX_ALLOWED_TILT_DEGREES:.1f}°"
        )
        print(f"{asset.name}: {angle:.2f}°")

    print("六类飞行弹玩家/敌方素材均朝正右")


if __name__ == "__main__":
    main()
