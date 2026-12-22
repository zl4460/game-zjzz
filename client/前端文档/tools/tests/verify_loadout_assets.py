#!/usr/bin/env python3
"""Verify the first two-slot armor eight-direction asset slice."""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image


REPO_ROOT = Path(__file__).resolve().parents[4]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
ARMOR_ROOT = (
    PROJECT_ROOT
    / "assets"
    / "resources"
    / "ui"
    / "Loadout"
    / "Armor"
    / "armor-track-test"
)
DIRECTIONS = ("s", "se", "e", "ne", "n", "nw", "w", "sw")
FRAME_SIZE = 512
ATLAS_SIZE = (2048, 1024)


def bbox(alpha: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.nonzero(alpha > 16)
    assert len(xs) > 0, "方向帧不能为空"
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def main() -> None:
    assert ARMOR_ROOT.is_dir(), f"缺少装甲资源目录：{ARMOR_ROOT}"
    frames: list[np.ndarray] = []
    for direction in DIRECTIONS:
        path = ARMOR_ROOT / f"{direction}.png"
        assert path.is_file(), f"缺少方向帧：{path}"
        image = Image.open(path).convert("RGBA")
        assert image.size == (FRAME_SIZE, FRAME_SIZE), (
            f"{direction} 必须为 512×512，实际 {image.size}"
        )
        rgba = np.asarray(image)
        alpha = rgba[:, :, 3]
        assert alpha.min() == 0 and alpha.max() == 255, (
            f"{direction} 必须包含透明背景和实体像素"
        )
        assert alpha[0, :].max() == 0
        assert alpha[-1, :].max() == 0
        assert alpha[:, 0].max() == 0
        assert alpha[:, -1].max() == 0
        x0, y0, x1, y1 = bbox(alpha)
        assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488, (
            f"{direction} 透明安全边距不足：{(x0, y0, x1, y1)}"
        )
        center_x = (x0 + x1) / 2
        center_y = (y0 + y1) / 2
        assert abs(center_x - 256) <= 2, (
            f"{direction} 水平中心偏移：{center_x}"
        )
        assert abs(center_y - 256) <= 2, (
            f"{direction} 垂直中心偏移：{center_y}"
        )

        width = x1 - x0
        height = y1 - y0
        if direction in {"s", "n"}:
            assert height / width >= 1.35, f"{direction} 纵向比例异常"
        elif direction in {"e", "w"}:
            assert width / height >= 1.15, f"{direction} 横向比例异常"
        else:
            assert 0.85 <= width / height <= 1.15, (
                f"{direction} 斜向比例异常：{width / height:.3f}"
            )

        component_count, _, stats, _ = cv2.connectedComponentsWithStats(
            (alpha > 24).astype(np.uint8),
            8,
        )
        major_components = [
            int(stats[index, cv2.CC_STAT_AREA])
            for index in range(1, component_count)
            if stats[index, cv2.CC_STAT_AREA] >= 24
        ]
        assert len(major_components) == 1, (
            f"{direction} 只能有一个完整装甲主体，实际组件 {major_components}"
        )
        frames.append(rgba)

        meta_path = path.with_name(path.name + ".meta")
        assert meta_path.is_file(), f"缺少 Cocos meta：{meta_path}"
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        sprite = meta["subMetas"]["f9941"]["userData"]
        assert sprite["trimType"] == "custom", f"{direction} 必须禁止自动紧裁"
        assert sprite["width"] == 512 and sprite["height"] == 512
        assert sprite["trimX"] == 0 and sprite["trimY"] == 0
        assert sprite["pivotX"] == 0.5 and sprite["pivotY"] == 0.5

    atlas_path = ARMOR_ROOT / "armor-track-test-8dir.png"
    assert atlas_path.is_file(), f"缺少八方向图集：{atlas_path}"
    atlas = np.asarray(Image.open(atlas_path).convert("RGBA"))
    assert atlas.shape[1] == ATLAS_SIZE[0]
    assert atlas.shape[0] == ATLAS_SIZE[1]
    for index, frame in enumerate(frames):
        col = index % 4
        row = index // 4
        cell = atlas[
            row * FRAME_SIZE:(row + 1) * FRAME_SIZE,
            col * FRAME_SIZE:(col + 1) * FRAME_SIZE,
        ]
        assert np.array_equal(cell, frame), (
            f"图集第 {index + 1} 格与 {DIRECTIONS[index]} 单体帧不一致"
        )

    atlas_meta_path = atlas_path.with_name(atlas_path.name + ".meta")
    assert atlas_meta_path.is_file()
    atlas_meta = json.loads(atlas_meta_path.read_text(encoding="utf-8"))
    atlas_sprite = atlas_meta["subMetas"]["f9941"]["userData"]
    assert atlas_sprite["trimType"] == "custom"
    assert atlas_sprite["width"] == ATLAS_SIZE[0]
    assert atlas_sprite["height"] == ATLAS_SIZE[1]

    preview_path = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_vertical_slice"
        / "armor-track-test-8dir-preview.jpg"
    )
    assert preview_path.is_file(), "缺少八方向验收预览图"

    weapon_root = (
        PROJECT_ROOT
        / "assets"
        / "resources"
        / "ui"
        / "Loadout"
        / "Weapon"
        / "weapon-cannon-test"
    )
    weapon_path = weapon_root / "weapon-cannon-test.png"
    assert weapon_path.is_file(), f"缺少默认重炮八方向帧：{weapon_path}"
    weapon_image = Image.open(weapon_path).convert("RGBA")
    assert weapon_image.size == (FRAME_SIZE, FRAME_SIZE)
    weapon = np.asarray(weapon_image)
    weapon_alpha = weapon[:, :, 3]
    assert weapon_alpha.min() == 0 and weapon_alpha.max() == 255
    assert weapon_alpha[0, :].max() == 0
    assert weapon_alpha[-1, :].max() == 0
    assert weapon_alpha[:, 0].max() == 0
    assert weapon_alpha[:, -1].max() == 0
    wx0, wy0, wx1, wy1 = bbox(weapon_alpha)
    assert wx0 >= 24 and wy0 >= 24 and wx1 <= 488 and wy1 <= 488
    assert wy1 - wy0 > wx1 - wx0, "默认重炮 S 帧必须保持纵向炮管延伸"
    assert weapon_alpha[wy0 + 10, (wx0 + wx1) // 2] > 0
    assert weapon_alpha[wy1 - 10, (wx0 + wx1) // 2] > 0

    weapon_meta_path = weapon_path.with_name(weapon_path.name + ".meta")
    assert weapon_meta_path.is_file()
    weapon_meta = json.loads(weapon_meta_path.read_text(encoding="utf-8"))
    weapon_sprite = weapon_meta["subMetas"]["f9941"]["userData"]
    assert weapon_sprite["trimType"] == "custom"
    assert weapon_sprite["width"] == 512 and weapon_sprite["height"] == 512
    assert weapon_sprite["pivotX"] == 0.5
    assert weapon_sprite["pivotY"] == 0.5

    weapon_preview_path = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_generated_8dir"
        / "previews"
        / "weapon-cannon-test-8dir-preview.jpg"
    )
    assert weapon_preview_path.is_file(), "缺少默认重炮八方向验收图"

    batch_preview_root = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_batch_01"
        / "previews"
    )
    batch_raw_root = batch_preview_root.parent / "raw"
    for armor_id in (
        "armor-wheel-dart",
        "armor-hover-kite",
        "armor-track-bulwark",
    ):
        root = ARMOR_ROOT.parent / armor_id
        assert root.is_dir(), f"缺少扩展装甲目录：{root}"
        batch_frames: list[np.ndarray] = []
        for direction in DIRECTIONS:
            path = root / f"{direction}.png"
            assert path.is_file(), f"缺少扩展装甲方向帧：{path}"
            rgba = np.asarray(Image.open(path).convert("RGBA"))
            assert rgba.shape == (FRAME_SIZE, FRAME_SIZE, 4)
            alpha = rgba[:, :, 3]
            assert alpha.min() == 0 and alpha.max() == 255
            assert alpha[0, :].max() == 0
            assert alpha[-1, :].max() == 0
            assert alpha[:, 0].max() == 0
            assert alpha[:, -1].max() == 0
            x0, y0, x1, y1 = bbox(alpha)
            assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488
            assert alpha[256, 256] >= 250, (
                f"{armor_id}/{direction} 炮塔安装中心必须保持固定"
            )
            count, _, stats, _ = cv2.connectedComponentsWithStats(
                (alpha > 24).astype(np.uint8),
                8,
            )
            major = [
                int(stats[index, cv2.CC_STAT_AREA])
                for index in range(1, count)
                if stats[index, cv2.CC_STAT_AREA] >= 24
            ]
            assert len(major) == 1, (
                f"{armor_id}/{direction} 只能保留一个主体，实际 {major}"
            )
            meta = json.loads(
                path.with_name(path.name + ".meta").read_text("utf-8")
            )
            sprite = meta["subMetas"]["f9941"]["userData"]
            assert sprite["trimType"] == "custom"
            assert sprite["width"] == 512 and sprite["height"] == 512
            assert sprite["pivotX"] == 0.5 and sprite["pivotY"] == 0.5
            batch_frames.append(rgba)

        atlas_path = root / f"{armor_id}-8dir.png"
        assert atlas_path.is_file(), f"缺少扩展装甲图集：{atlas_path}"
        atlas = np.asarray(Image.open(atlas_path).convert("RGBA"))
        assert atlas.shape[:2] == (ATLAS_SIZE[1], ATLAS_SIZE[0])
        for index, frame in enumerate(batch_frames):
            col = index % 4
            row = index // 4
            cell = atlas[
                row * FRAME_SIZE:(row + 1) * FRAME_SIZE,
                col * FRAME_SIZE:(col + 1) * FRAME_SIZE,
            ]
            assert np.array_equal(cell, frame)
        assert (
            batch_preview_root / f"{armor_id}-8dir-preview.jpg"
        ).is_file(), f"缺少扩展装甲验收预览：{armor_id}"
        assert (batch_raw_root / f"{armor_id}-south.jpg").is_file()

    batch_weapons = (
        ("weapon-autocannon-vulcan", 0.5, 0.5),
        ("weapon-flame-bellows", 0.5, 0.5),
        ("weapon-missile-swarm", 0.5, 0.5),
        ("weapon-energy-breaker", 0.5, 0.5),
    )
    for weapon_id, pivot_x, pivot_y in batch_weapons:
        root = PROJECT_ROOT / "assets" / "resources" / "ui" / "Loadout" / "Weapon" / weapon_id
        path = root / f"{weapon_id}.png"
        assert path.is_file(), f"缺少扩展武器图：{path}"
        rgba = np.asarray(Image.open(path).convert("RGBA"))
        assert rgba.shape == (FRAME_SIZE, FRAME_SIZE, 4)
        alpha = rgba[:, :, 3]
        assert alpha.min() == 0 and alpha.max() == 255
        assert alpha[0, :].max() == 0
        assert alpha[-1, :].max() == 0
        assert alpha[:, 0].max() == 0
        assert alpha[:, -1].max() == 0
        x0, y0, x1, y1 = bbox(alpha)
        assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488
        assert y1 > 350, f"{weapon_id} 炮口/发射端必须朝下"
        count, _, stats, _ = cv2.connectedComponentsWithStats(
            (alpha > 24).astype(np.uint8),
            8,
        )
        major = [
            int(stats[index, cv2.CC_STAT_AREA])
            for index in range(1, count)
            if stats[index, cv2.CC_STAT_AREA] >= 24
        ]
        assert len(major) == 1, f"{weapon_id} 只能保留一个主体"
        assert alpha[256, 256] > 0, f"{weapon_id} 旋转中心像素不能为空"
        meta = json.loads(
            path.with_name(path.name + ".meta").read_text("utf-8")
        )
        sprite = meta["subMetas"]["f9941"]["userData"]
        assert sprite["trimType"] == "custom"
        assert sprite["width"] == 512 and sprite["height"] == 512
        assert abs(sprite["pivotX"] - pivot_x) < 0.00001
        assert abs(sprite["pivotY"] - pivot_y) < 0.00001
        assert (
            batch_preview_root / f"{weapon_id}-pivot-preview.jpg"
        ).is_file(), f"缺少武器枢轴预览：{weapon_id}"
        assert (batch_raw_root / f"{weapon_id}-south.jpg").is_file()

    icon_root = PROJECT_ROOT / "assets" / "resources" / "ui" / "ItemIcons"
    for icon_name in ("chip-rate", "chip-penetration"):
        icon_path = icon_root / f"{icon_name}.png"
        assert icon_path.is_file(), f"缺少新芯片图标：{icon_path}"
        icon = Image.open(icon_path).convert("RGBA")
        assert icon.size == (256, 256)
        icon_alpha = np.asarray(icon)[:, :, 3]
        assert icon_alpha.min() == 0 and icon_alpha.max() == 255
        assert icon_alpha[0, :].max() == 0
        assert icon_alpha[-1, :].max() == 0
        assert icon_alpha[:, 0].max() == 0
        assert icon_alpha[:, -1].max() == 0
        meta_path = icon_path.with_name(icon_path.name + ".meta")
        assert meta_path.is_file(), f"缺少芯片图标 meta：{meta_path}"
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        sprite = meta["subMetas"]["f9941"]["userData"]
        assert sprite["trimType"] == "custom"
        assert sprite["width"] == 256 and sprite["height"] == 256

    chip_preview_path = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_vertical_slice"
        / "chips"
        / "loadout-chip-icons-preview.jpg"
    )
    assert chip_preview_path.is_file(), "缺少两枚新芯片图标验收预览"

    batch_02_preview_root = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_batch_02"
        / "previews"
    )
    batch_02_raw_root = batch_02_preview_root.parent / "raw"
    batch_02_armors = (
        ("armor-track-badger", "armor-track-badger-south-c8.jpg"),
    )
    for armor_id, raw_name in batch_02_armors:
        root = ARMOR_ROOT.parent / armor_id
        assert root.is_dir(), f"缺少第二批装甲目录：{root}"
        frames: list[np.ndarray] = []
        for direction in DIRECTIONS:
            path = root / f"{direction}.png"
            assert path.is_file(), f"缺少第二批装甲方向帧：{path}"
            rgba = np.asarray(Image.open(path).convert("RGBA"))
            assert rgba.shape == (FRAME_SIZE, FRAME_SIZE, 4)
            alpha = rgba[:, :, 3]
            assert alpha.min() == 0 and alpha.max() == 255
            assert alpha[0, :].max() == 0
            assert alpha[-1, :].max() == 0
            assert alpha[:, 0].max() == 0
            assert alpha[:, -1].max() == 0
            x0, y0, x1, y1 = bbox(alpha)
            assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488
            assert alpha[256, 256] >= 250, (
                f"{armor_id}/{direction} 空炮座中心必须保留实体装甲"
            )
            count, _, stats, _ = cv2.connectedComponentsWithStats(
                (alpha > 24).astype(np.uint8),
                8,
            )
            major = [
                int(stats[index, cv2.CC_STAT_AREA])
                for index in range(1, count)
                if stats[index, cv2.CC_STAT_AREA] >= 24
            ]
            assert len(major) == 1, (
                f"{armor_id}/{direction} 只能保留一个主体，实际 {major}"
            )
            meta = json.loads(
                path.with_name(path.name + ".meta").read_text("utf-8")
            )
            sprite = meta["subMetas"]["f9941"]["userData"]
            assert sprite["trimType"] == "custom"
            assert sprite["width"] == 512 and sprite["height"] == 512
            frames.append(rgba)

        atlas_path = root / f"{armor_id}-8dir.png"
        atlas = np.asarray(Image.open(atlas_path).convert("RGBA"))
        assert atlas.shape[:2] == (ATLAS_SIZE[1], ATLAS_SIZE[0])
        for index, frame in enumerate(frames):
            col = index % 4
            row = index // 4
            assert np.array_equal(
                atlas[
                    row * FRAME_SIZE:(row + 1) * FRAME_SIZE,
                    col * FRAME_SIZE:(col + 1) * FRAME_SIZE,
                ],
                frame,
            )
        assert (batch_02_preview_root / f"{armor_id}-8dir-preview.jpg").is_file()
        assert (batch_02_raw_root / raw_name).is_file()

    batch_02_weapons = (
        ("weapon-laser-helix", "weapon-laser-helix-south-c6.jpg"),
        ("weapon-cannon-rail", "weapon-cannon-rail-south-c6.jpg"),
    )
    for weapon_id, raw_name in batch_02_weapons:
        root = (
            PROJECT_ROOT
            / "assets"
            / "resources"
            / "ui"
            / "Loadout"
            / "Weapon"
            / weapon_id
        )
        path = root / f"{weapon_id}.png"
        rgba = np.asarray(Image.open(path).convert("RGBA"))
        assert rgba.shape == (FRAME_SIZE, FRAME_SIZE, 4)
        alpha = rgba[:, :, 3]
        assert alpha.min() == 0 and alpha.max() == 255
        assert alpha[0, :].max() == 0
        assert alpha[-1, :].max() == 0
        assert alpha[:, 0].max() == 0
        assert alpha[:, -1].max() == 0
        x0, y0, x1, y1 = bbox(alpha)
        assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488
        assert y1 > 350, f"{weapon_id} 炮口必须朝下"
        count, _, stats, _ = cv2.connectedComponentsWithStats(
            (alpha > 24).astype(np.uint8),
            8,
        )
        major = [
            int(stats[index, cv2.CC_STAT_AREA])
            for index in range(1, count)
            if stats[index, cv2.CC_STAT_AREA] >= 24
        ]
        assert len(major) == 1, f"{weapon_id} 只能保留一个主体"
        assert alpha[256, 256] > 0, f"{weapon_id} 旋转中心像素不能为空"
        meta = json.loads(
            path.with_name(path.name + ".meta").read_text("utf-8")
        )
        sprite = meta["subMetas"]["f9941"]["userData"]
        assert sprite["trimType"] == "custom"
        assert sprite["width"] == 512 and sprite["height"] == 512
        assert (batch_02_preview_root / f"{weapon_id}-pivot-preview.jpg").is_file()
        assert (batch_02_raw_root / raw_name).is_file()

    generated_weapon_ids = (
        "weapon-cannon-rail",
        "weapon-flame-bellows",
        "weapon-cannon-test",
        "weapon-laser-helix",
        "weapon-autocannon-vulcan",
        "weapon-missile-swarm",
        "weapon-energy-breaker",
    )
    for weapon_id in generated_weapon_ids:
        weapon_root = (
            PROJECT_ROOT
            / "assets"
            / "resources"
            / "ui"
            / "Loadout"
            / "Weapon"
            / weapon_id
        )
        frames: list[np.ndarray] = []
        for direction in DIRECTIONS:
            path = weapon_root / f"{direction}.png"
            assert path.is_file(), f"缺少武器八方向帧：{path}"
            rgba = np.asarray(Image.open(path).convert("RGBA"))
            assert rgba.shape == (FRAME_SIZE, FRAME_SIZE, 4)
            alpha = rgba[:, :, 3]
            assert alpha.min() == 0 and alpha.max() == 255
            assert alpha[0, :].max() == 0
            assert alpha[-1, :].max() == 0
            assert alpha[:, 0].max() == 0
            assert alpha[:, -1].max() == 0
            x0, y0, x1, y1 = bbox(alpha)
            assert x0 >= 24 and y0 >= 24 and x1 <= 488 and y1 <= 488
            assert alpha[256, 256] > 0, (
                f"{weapon_id}/{direction} 圆形底座中心不能为空"
            )
            count, _, stats, _ = cv2.connectedComponentsWithStats(
                (alpha > 24).astype(np.uint8),
                8,
            )
            major = [
                int(stats[index, cv2.CC_STAT_AREA])
                for index in range(1, count)
                if stats[index, cv2.CC_STAT_AREA] >= 24
            ]
            assert len(major) == 1, (
                f"{weapon_id}/{direction} 只能保留一个主体，实际 {major}"
            )
            meta = json.loads(
                path.with_name(path.name + ".meta").read_text("utf-8")
            )
            sprite = meta["subMetas"]["f9941"]["userData"]
            assert sprite["trimType"] == "custom"
            assert sprite["width"] == 512 and sprite["height"] == 512
            assert sprite["pivotX"] == 0.5 and sprite["pivotY"] == 0.5
            frames.append(rgba)

        atlas_path = weapon_root / f"{weapon_id}-8dir.png"
        atlas = np.asarray(Image.open(atlas_path).convert("RGBA"))
        assert atlas.shape[:2] == (ATLAS_SIZE[1], ATLAS_SIZE[0])
        for index, frame in enumerate(frames):
            col = index % 4
            row = index // 4
            assert np.array_equal(
                atlas[
                    row * FRAME_SIZE:(row + 1) * FRAME_SIZE,
                    col * FRAME_SIZE:(col + 1) * FRAME_SIZE,
                ],
                frame,
            )

    generated_session = (
        REPO_ROOT
        / "client"
        / "前端文档"
        / "holopix_sessions"
        / "loadout_generated_8dir"
    )
    assert (
        generated_session / "raw" / "armor-wheel-dart-8dir.jpg"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-cannon-rail-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-flame-bellows-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-cannon-test-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-laser-helix-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-autocannon-vulcan-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-missile-swarm-8dir.png"
    ).is_file()
    assert (
        generated_session / "raw" / "weapon-energy-breaker-8dir.png"
    ).is_file()
    assert (
        generated_session / "previews" / "armor-wheel-dart-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-cannon-rail-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-flame-bellows-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-cannon-test-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-laser-helix-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-autocannon-vulcan-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-missile-swarm-8dir-preview.jpg"
    ).is_file()
    assert (
        generated_session / "previews" / "weapon-energy-breaker-8dir-preview.jpg"
    ).is_file()

    catalog = json.loads(
        (PROJECT_ROOT / "assets" / "config" / "loadout.p0.json").read_text(
            "utf-8"
        )
    )
    for weapon_id in generated_weapon_ids:
        visual = next(
            weapon["visual"]
            for weapon in catalog["weapons"]
            if weapon["id"] == weapon_id
        )
        assert "renderMode" not in visual
        assert "pivot" not in visual
        assert "muzzleOffset" not in visual
        assert visual["eightDirectionAtlas"].endswith(
            f"/{weapon_id}-8dir"
        )
        assert list(visual["directionFrames"].keys()) == [
            "S",
            "SE",
            "E",
            "NE",
            "N",
            "NW",
            "W",
            "SW",
        ]
        offsets = visual["directionMuzzleOffsets"]
        diagonal_y_min = 30 if weapon_id == "weapon-missile-swarm" else 80
        cardinal_min = 120 if weapon_id == "weapon-missile-swarm" else 150
        assert offsets["S"]["y"] < -cardinal_min
        assert offsets["N"]["y"] > cardinal_min
        assert offsets["E"]["x"] > cardinal_min
        assert offsets["W"]["x"] < -cardinal_min
        assert (
            offsets["SE"]["x"] > 100
            and offsets["SE"]["y"] < -diagonal_y_min
        )
        assert (
            offsets["NE"]["x"] > 100
            and offsets["NE"]["y"] > diagonal_y_min
        )
        assert (
            offsets["NW"]["x"] < -100
            and offsets["NW"]["y"] > diagonal_y_min
        )
        assert (
            offsets["SW"]["x"] < -100
            and offsets["SW"]["y"] < -diagonal_y_min
        )

    manifest = json.loads(
        (batch_02_preview_root.parent / "manifest.json").read_text("utf-8")
    )
    assert manifest["armors"][0]["source"] == "armor-track-badger-south-c8.jpg"
    assert manifest["weapons"][0]["source"] == "weapon-laser-helix-south-c6.jpg"
    assert manifest["weapons"][1]["source"] == "weapon-cannon-rail-south-c6.jpg"
    print(
        "两槽位装甲/武器八方向图、旋转武器枢轴与芯片图标校验通过"
    )


if __name__ == "__main__":
    main()
