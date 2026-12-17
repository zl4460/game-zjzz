#!/usr/bin/env python3
"""Pixel-level QA for size-aware 512px part-assembly sprites."""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image


SCRIPT_PATH = Path(__file__).resolve()
CLIENT_ROOT = SCRIPT_PATH.parents[3]
IMAGE_TOOLS = SCRIPT_PATH.parents[1] / "images"
sys.path.insert(0, str(IMAGE_TOOLS))

from part_assembly_layout import (  # noqa: E402
    CANVAS_SIZE,
    PART_SIZES,
    PART_SLOTS,
    normalized_size,
    visible_bbox,
    world_bbox,
)


ICON_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/PartIcons"
SPRITE_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/PartAssembly"


def main() -> None:
    entries = json.load(sys.stdin)
    assert isinstance(entries, list) and len(entries) == 26
    entries_by_id = {entry["partId"]: entry for entry in entries}
    assert len(entries_by_id) == 26
    assert set(entries_by_id) == set(PART_SLOTS)

    areas: dict[str, dict[str, list[int]]] = defaultdict(
        lambda: defaultdict(list)
    )
    masks: dict[str, np.ndarray] = {}
    for part_id, entry in entries_by_id.items():
        slot = PART_SLOTS[part_id]
        size_class = PART_SIZES[part_id]
        assert entry["slot"] == slot, f"{part_id} 槽位规则不一致"
        assert entry["sizeClass"] == size_class, f"{part_id} 尺寸等级不一致"

        sprite = Image.open(SPRITE_ROOT / f"{part_id}.png").convert("RGBA")
        icon = Image.open(ICON_ROOT / f"{part_id}.png").convert("RGBA")
        assert sprite.size == (CANVAS_SIZE, CANVAS_SIZE)
        bbox = visible_bbox(sprite)
        actual_size = bbox[2] - bbox[0], bbox[3] - bbox[1]
        expected_size = normalized_size(part_id, icon)
        assert actual_size == expected_size, (
            f"{part_id} 轮廓 {actual_size} 与 Icon 归一化目标 "
            f"{expected_size} 不一致"
        )
        meta = json.loads(
            (SPRITE_ROOT / f"{part_id}.png.meta").read_text()
        )
        frame = next(
            value
            for value in meta["subMetas"].values()
            if value.get("importer") == "sprite-frame"
        )
        frame_data = frame["userData"]
        assert frame_data["trimType"] == "custom"
        assert (
            frame_data["trimX"],
            frame_data["trimY"],
            frame_data["width"],
            frame_data["height"],
            frame_data["rawWidth"],
            frame_data["rawHeight"],
        ) == (0, 0, CANVAS_SIZE, CANVAS_SIZE, CANVAS_SIZE, CANVAS_SIZE), (
            f"{part_id} 装配图必须保留完整 512×512 共画布，禁止自动紧裁"
        )

        x0, y0, x1, y1 = world_bbox(part_id, sprite)
        bounds = entry["allowedBounds"]
        assert x0 >= bounds["minX"], f"{part_id} 左轮廓越界：{x0}"
        assert y0 >= bounds["minY"], f"{part_id} 下轮廓越界：{y0}"
        assert x1 <= bounds["maxX"], f"{part_id} 右轮廓越界：{x1}"
        assert y1 <= bounds["maxY"], f"{part_id} 上轮廓越界：{y1}"
        areas[slot][size_class].append(actual_size[0] * actual_size[1])
        masks[part_id] = world_mask(sprite, entry["mount"])

    checked_groups = 0
    for slot, groups in areas.items():
        if "S" in groups and "M" in groups:
            assert min(groups["M"]) > max(groups["S"]), (
                f"{slot} 的 M 级轮廓应大于 S 级"
            )
            checked_groups += 1
        if "M" in groups and "L" in groups:
            assert min(groups["L"]) > max(groups["M"]), (
                f"{slot} 的 L 级轮廓应大于 M 级"
            )
            checked_groups += 1
    assert checked_groups >= 6, "尺寸层级检查覆盖不足"
    for upper, lower in [
        *product(
            ["upper-light", "upper-reactive"],
            ["lower-hover", "lower-track", "lower-wheel", "lower-quad"],
        ),
        *product(["upper-heavy"], ["lower-track", "lower-quad"]),
        *product(["upper-command"], ["lower-quad"]),
    ]:
        assert_contact(masks, upper, lower, "上身与底盘")

    for upper in [
        "upper-light",
        "upper-heavy",
        "upper-reactive",
        "upper-command",
    ]:
        for primary in [
            "weapon-mg",
            "weapon-cannon",
            "weapon-laser",
            "weapon-energy",
            "weapon-missile-main",
            "weapon-flame",
        ]:
            if upper == "upper-command" and primary == "weapon-energy":
                continue
            assert_contact(masks, upper, primary, "上身与主武器")
        for secondary in [
            "weapon-missile",
            "secondary-grenade",
            "secondary-laser",
            "secondary-flame",
        ]:
            assert_contact(masks, upper, secondary, "上身与副武器")
        for aux in ["aux-repair", "aux-shield", "aux-ammo", "aux-radar"]:
            if upper == "upper-command" and aux == "aux-radar":
                continue
            assert_contact(masks, upper, aux, "上身与辅助")
        for core in ["core-r1", "core-r2", "core-c1", "core-h1"]:
            assert_contact(masks, upper, core, "上身与核心")
    print("26 个装配 Sprite 的轮廓、边界和 S/M/L 层级校验通过")

def world_mask(image: Image.Image, mount: dict[str, float]) -> np.ndarray:
    alpha = np.asarray(image.convert("RGBA"))[:, :, 3] > 16
    y, x = np.nonzero(alpha)
    screen_x = np.round(x + mount["x"]).astype(int)
    screen_y = np.round(y - mount["y"]).astype(int)
    mask = np.zeros((CANVAS_SIZE, CANVAS_SIZE), dtype=bool)
    visible = (
        (screen_x >= 0)
        & (screen_x < CANVAS_SIZE)
        & (screen_y >= 0)
        & (screen_y < CANVAS_SIZE)
    )
    mask[screen_y[visible], screen_x[visible]] = True
    return mask


def assert_contact(
    masks: dict[str, np.ndarray],
    left: str,
    right: str,
    label: str,
) -> None:
    overlap = int(np.logical_and(masks[left], masks[right]).sum())
    assert overlap > 0, f"{label}未实际搭接：{left} + {right}"


def product(left: list[str], right: list[str]) -> list[tuple[str, str]]:
    return [(first, second) for first in left for second in right]


if __name__ == "__main__":
    main()
