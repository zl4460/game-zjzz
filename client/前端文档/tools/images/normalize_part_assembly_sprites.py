#!/usr/bin/env python3
"""Normalize approved 256px part icons into size-aware 512px assembly sprites."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

from part_assembly_layout import (
    CANVAS_SIZE,
    PART_SIZES,
    PART_SLOTS,
    normalize_icon,
    project_client_root,
    target_box,
)


SCRIPT_PATH = Path(__file__).resolve()
CLIENT_ROOT = project_client_root(SCRIPT_PATH)
ICON_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/PartIcons"
SPRITE_ROOT = CLIENT_ROOT / "Zjzz/assets/resources/ui/PartAssembly"


def main() -> None:
    assert len(PART_SLOTS) == 26
    SPRITE_ROOT.mkdir(parents=True, exist_ok=True)
    for part_id in sorted(PART_SLOTS):
        icon_path = ICON_ROOT / f"{part_id}.png"
        assert icon_path.exists(), f"缺少正式 Icon：{icon_path}"
        icon = Image.open(icon_path)
        sprite = normalize_icon(part_id, icon)
        bbox = sprite.getchannel("A").getbbox()
        assert bbox is not None
        sprite.save(SPRITE_ROOT / f"{part_id}.png", optimize=True)
        width = bbox[2] - bbox[0]
        height = bbox[3] - bbox[1]
        box = target_box(part_id)
        assert sprite.size == (CANVAS_SIZE, CANVAS_SIZE)
        assert width <= box[0] and height <= box[1]
        assert width == box[0] or height == box[1]
        print(
            f"{part_id:20} {PART_SLOTS[part_id]:15} "
            f"{PART_SIZES[part_id]} {width:3}x{height:<3}"
        )
    print("26 个装配 Sprite 已按槽位与 S/M/L 目标轮廓归一化")


if __name__ == "__main__":
    main()
