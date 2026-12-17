#!/usr/bin/env python3
"""Pixel-level QA for size-aware 512px part-assembly sprites."""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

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

        x0, y0, x1, y1 = world_bbox(part_id, sprite)
        bounds = entry["allowedBounds"]
        assert x0 >= bounds["minX"], f"{part_id} 左轮廓越界：{x0}"
        assert y0 >= bounds["minY"], f"{part_id} 下轮廓越界：{y0}"
        assert x1 <= bounds["maxX"], f"{part_id} 右轮廓越界：{x1}"
        assert y1 <= bounds["maxY"], f"{part_id} 上轮廓越界：{y1}"
        areas[slot][size_class].append(actual_size[0] * actual_size[1])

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
    print("26 个装配 Sprite 的轮廓、边界和 S/M/L 层级校验通过")


if __name__ == "__main__":
    main()
