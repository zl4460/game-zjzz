#!/usr/bin/env python3
"""Build normalized batch-01 armor and weapon assets from Holopix originals."""

from __future__ import annotations

import argparse
import json
import math
import uuid
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw


DIRECTIONS = ("S", "SE", "E", "NE", "N", "NW", "W", "SW")
DIRECTION_ANGLES = {
    "S": 0,
    "SE": 45,
    "E": 90,
    "NE": 135,
    "N": 180,
    "NW": 225,
    "W": 270,
    "SW": 315,
}
FRAME_SIZE = 512
ATLAS_SIZE = (2048, 1024)
WORK_SIZE = 640
UUID_NAMESPACE = uuid.UUID("7712a122-d952-4c94-9d44-a5e20602f62b")

SCRIPT_DIR = Path(__file__).resolve().parent
DOCS_ROOT = SCRIPT_DIR.parent.parent
REPO_ROOT = DOCS_ROOT.parents[1]
PROJECT_ROOT = REPO_ROOT / "client" / "Zjzz"
UI_ROOT = PROJECT_ROOT / "assets" / "resources" / "ui"
ARMOR_OUTPUT_ROOT = UI_ROOT / "Loadout" / "Armor"
WEAPON_OUTPUT_ROOT = UI_ROOT / "Loadout" / "Weapon"
BATCH_ROOT = DOCS_ROOT / "holopix_sessions" / "loadout_batch_01"
RAW_ROOT = BATCH_ROOT / "raw"
PREVIEW_ROOT = BATCH_ROOT / "previews"
MANIFEST_PATH = BATCH_ROOT / "manifest.json"


@dataclass(frozen=True)
class ArmorAsset:
    asset_id: str
    raw_name: str
    footprint: int
    pivot_640: tuple[float, float]
    exclude_boxes_640: tuple[tuple[float, float, float, float], ...] = ()
    clean_shadow: bool = False


@dataclass(frozen=True)
class WeaponAsset:
    asset_id: str
    raw_name: str
    target_diameter: int
    pivot_640: tuple[float, float]
    muzzle_640: tuple[float, float]
    open_kernel: int = 7
    close_kernel: int = 0


BATCH_01_ARMORS = (
    ArmorAsset(
        "armor-wheel-dart",
        "armor-wheel-dart-south.jpg",
        344,
        (304.2, 282.6),
        ((0.0, 0.885, 0.20, 1.0),),
    ),
    ArmorAsset(
        "armor-hover-kite",
        "armor-hover-kite-south.jpg",
        392,
        (316.2, 261.0),
    ),
    ArmorAsset(
        "armor-track-bulwark",
        "armor-track-bulwark-south.jpg",
        464,
        (317.4, 241.8),
    ),
)

BATCH_01_WEAPONS = (
    WeaponAsset(
        "weapon-autocannon-vulcan",
        "weapon-autocannon-vulcan-south.jpg",
        432,
        (311.4, 238.2),
        (304.0, 570.0),
    ),
    WeaponAsset(
        "weapon-flame-bellows",
        "weapon-flame-bellows-south.jpg",
        420,
        (319.8, 282.6),
        (320.0, 575.0),
    ),
    WeaponAsset(
        "weapon-missile-swarm",
        "weapon-missile-swarm-south.jpg",
        440,
        (319.0, 316.0),
        (320.0, 332.0),
        close_kernel=31,
    ),
    WeaponAsset(
        "weapon-energy-breaker",
        "weapon-energy-breaker-south.jpg",
        456,
        (313.8, 247.8),
        (316.0, 560.0),
    ),
)

BATCH_02_ARMORS = (
    ArmorAsset(
        "armor-track-badger",
        "armor-track-badger-south-c8.jpg",
        380,
        (320.0, 260.0),
        clean_shadow=True,
    ),
)

BATCH_02_WEAPONS = (
    WeaponAsset(
        "weapon-laser-helix",
        "weapon-laser-helix-south-c6.jpg",
        420,
        (296.0, 270.8),
        (314.0, 552.0),
    ),
    WeaponAsset(
        "weapon-cannon-rail",
        "weapon-cannon-rail-south-c6.jpg",
        448,
        (298.0, 258.0),
        (300.0, 552.0),
    ),
)


def main() -> None:
    global BATCH_ROOT, RAW_ROOT, PREVIEW_ROOT, MANIFEST_PATH
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--batch",
        choices=("01", "02"),
        default="01",
    )
    args = parser.parse_args()
    if args.batch == "01":
        batch_name = "loadout_batch_01"
        armors = BATCH_01_ARMORS
        weapons = BATCH_01_WEAPONS
    else:
        batch_name = "loadout_batch_02"
        armors = BATCH_02_ARMORS
        weapons = BATCH_02_WEAPONS
    BATCH_ROOT = DOCS_ROOT / "holopix_sessions" / batch_name
    RAW_ROOT = BATCH_ROOT / "raw"
    PREVIEW_ROOT = BATCH_ROOT / "previews"
    MANIFEST_PATH = BATCH_ROOT / "manifest.json"
    PREVIEW_ROOT.mkdir(parents=True, exist_ok=True)
    manifest = {"armors": [], "weapons": []}
    for armor in armors:
        manifest["armors"].append(build_armor(armor))
    for weapon in weapons:
        manifest["weapons"].append(build_weapon(weapon))
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"batch-{args.batch} assets built: {MANIFEST_PATH}")


def build_armor(asset: ArmorAsset) -> dict:
    raw = load_rgb(RAW_ROOT / asset.raw_name)
    height, width = raw.shape[:2]
    mask = armor_mask(
        raw,
        asset.exclude_boxes_640,
        asset.clean_shadow,
    )
    rgba = apply_alpha(raw, mask)
    pivot = scale_point_640(asset.pivot_640, width, height)
    radius = radial_extent(rgba[:, :, 3], pivot)
    scale = (asset.footprint / 2) / radius

    output_root = ARMOR_OUTPUT_ROOT / asset.asset_id
    output_root.mkdir(parents=True, exist_ok=True)
    ensure_directory_metas(output_root)
    frames: list[Image.Image] = []
    for direction in DIRECTIONS:
        frame = rotate_about_pivot(
            rgba,
            pivot,
            DIRECTION_ANGLES[direction],
            scale,
        )
        frames.append(frame)
        frame_path = output_root / f"{direction.lower()}.png"
        frame.save(frame_path)
        write_sprite_meta(
            frame_path,
            FRAME_SIZE,
            FRAME_SIZE,
            0.5,
            0.5,
        )

    atlas = Image.new("RGBA", ATLAS_SIZE, (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        col = index % 4
        row = index // 4
        atlas.paste(frame, (col * FRAME_SIZE, row * FRAME_SIZE))
    atlas_path = output_root / f"{asset.asset_id}-8dir.png"
    atlas.save(atlas_path)
    write_sprite_meta(
        atlas_path,
        ATLAS_SIZE[0],
        ATLAS_SIZE[1],
        0.5,
        0.5,
    )

    preview = Image.new("RGB", ATLAS_SIZE, (16, 23, 34))
    preview.paste(atlas, (0, 0), atlas)
    preview_path = PREVIEW_ROOT / f"{asset.asset_id}-8dir-preview.jpg"
    preview.save(preview_path, quality=92, subsampling=0)
    print(
        f"{asset.asset_id}: footprint={asset.footprint}, "
        f"pivot=({pivot[0]:.1f},{pivot[1]:.1f})"
    )
    return {
        "id": asset.asset_id,
        "source": asset.raw_name,
        "directions": list(DIRECTIONS),
        "frameSize": FRAME_SIZE,
        "atlasSize": list(ATLAS_SIZE),
        "footprintRadius": asset.footprint // 2,
        "bodyPivot": {"x": 0.5, "y": 0.5},
        "turretPivot": {"x": 0.5, "y": 0.5},
    }


def build_weapon(asset: WeaponAsset) -> dict:
    raw = load_rgb(RAW_ROOT / asset.raw_name)
    height, width = raw.shape[:2]
    mask = weapon_mask(raw, asset.open_kernel, asset.close_kernel)
    rgba = apply_alpha(raw, mask)
    pivot = scale_point_640(asset.pivot_640, width, height)
    muzzle = scale_point_640(asset.muzzle_640, width, height)
    radius = radial_extent(rgba[:, :, 3], pivot)
    scale = (asset.target_diameter / 2) / radius
    frame = rotate_about_pivot(rgba, pivot, 0, scale)

    output_root = WEAPON_OUTPUT_ROOT / asset.asset_id
    output_root.mkdir(parents=True, exist_ok=True)
    ensure_directory_metas(output_root)
    output_path = output_root / f"{asset.asset_id}.png"
    frame.save(output_path)
    write_sprite_meta(
        output_path,
        FRAME_SIZE,
        FRAME_SIZE,
        0.5,
        0.5,
    )

    muzzle_dx = (muzzle[0] - pivot[0]) * scale
    muzzle_dy = (muzzle[1] - pivot[1]) * scale
    muzzle_offset = {
        "x": round(muzzle_dx, 2),
        "y": round(-muzzle_dy, 2),
    }
    preview_path = PREVIEW_ROOT / f"{asset.asset_id}-pivot-preview.jpg"
    write_weapon_preview(frame, muzzle_offset, preview_path)
    print(
        f"{asset.asset_id}: diameter={asset.target_diameter}, "
        f"muzzle=({muzzle_offset['x']:.1f},{muzzle_offset['y']:.1f})"
    )
    return {
        "id": asset.asset_id,
        "source": asset.raw_name,
        "frameSize": FRAME_SIZE,
        "targetDiameter": asset.target_diameter,
        "pivot": {"x": 0.5, "y": 0.5},
        "muzzleOffset": muzzle_offset,
    }


def armor_mask(
    rgb: np.ndarray,
    exclude_boxes_640: tuple[tuple[float, float, float, float], ...],
    clean_shadow: bool = False,
) -> np.ndarray:
    work = resize_for_mask(rgb)
    bgr = cv2.cvtColor(work, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    rgb_float = work.astype(np.float32)
    chroma = rgb_float.max(axis=2) - rgb_float.min(axis=2)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad = cv2.GaussianBlur(np.hypot(gx, gy), (5, 5), 1.2)
    lap = np.abs(cv2.Laplacian(gray, cv2.CV_32F, ksize=3))
    texture = cv2.GaussianBlur(lap, (7, 7), 1.5)
    seed = (
        (
            ((chroma > 45) & (texture > 7))
            | ((texture > 9) & (grad > 20))
            | (gray > 165)
        )
        if clean_shadow
        else (
            (chroma > 38)
            | ((texture > 9) & (grad > 20))
            | (gray > 165)
        )
    ).astype(np.uint8)
    seed = keep_components(seed, 12)
    mask = cv2.morphologyEx(
        seed,
        cv2.MORPH_CLOSE,
        ellipse(17),
    )
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, ellipse(7))
    mask = largest_component(mask)
    for box in exclude_boxes_640:
        x0, y0, x1, y1 = box
        height, width = mask.shape
        left = max(0, round(x0 * width))
        top = max(0, round(y0 * height))
        right = min(width, round(x1 * width))
        bottom = min(height, round(y1 * height))
        mask[top:bottom, left:right] = 0
    fill_small_holes(mask, 30000 if clean_shadow else 1000)
    return restore_mask_size(mask, rgb.shape[1], rgb.shape[0])


def weapon_mask(
    rgb: np.ndarray,
    open_kernel: int,
    close_kernel: int,
) -> np.ndarray:
    work = resize_for_mask(rgb)
    bgr = cv2.cvtColor(work, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    rgb_float = work.astype(np.float32)
    chroma = rgb_float.max(axis=2) - rgb_float.min(axis=2)
    lap = np.abs(cv2.Laplacian(gray, cv2.CV_32F, ksize=3))
    texture = cv2.GaussianBlur(lap, (7, 7), 1.5)
    seed = ((chroma > 48) | ((gray < 105) & (texture > 10))).astype(np.uint8)
    seed = keep_components(seed, 25)
    seed = cv2.morphologyEx(seed, cv2.MORPH_CLOSE, ellipse(7))
    seed = cv2.morphologyEx(seed, cv2.MORPH_OPEN, ellipse(5))
    seed = largest_component(seed)

    dilated = cv2.dilate(seed, ellipse(25))
    eroded = cv2.erode(seed, ellipse(7))
    grab = np.full(seed.shape, cv2.GC_BGD, dtype=np.uint8)
    grab[dilated > 0] = cv2.GC_PR_BGD
    grab[seed > 0] = cv2.GC_PR_FGD
    grab[eroded > 0] = cv2.GC_FGD
    background = np.zeros((1, 65), dtype=np.float64)
    foreground = np.zeros((1, 65), dtype=np.float64)
    height, width = seed.shape
    cv2.grabCut(
        bgr,
        grab,
        (10, 10, width - 20, height - 20),
        background,
        foreground,
        3,
        cv2.GC_INIT_WITH_MASK,
    )
    mask = (
        (grab == cv2.GC_FGD) | (grab == cv2.GC_PR_FGD)
    ).astype(np.uint8)
    if close_kernel > 0:
        mask = cv2.morphologyEx(
            mask,
            cv2.MORPH_CLOSE,
            ellipse(close_kernel),
        )
    mask = cv2.morphologyEx(
        mask,
        cv2.MORPH_OPEN,
        ellipse(open_kernel),
    )
    mask = largest_component(mask)
    fill_small_holes(mask, 800)
    return restore_mask_size(mask, rgb.shape[1], rgb.shape[0])


def resize_for_mask(rgb: np.ndarray) -> np.ndarray:
    height, width = rgb.shape[:2]
    factor = WORK_SIZE / max(height, width)
    return cv2.resize(
        rgb,
        (round(width * factor), round(height * factor)),
        interpolation=cv2.INTER_AREA,
    )


def restore_mask_size(mask: np.ndarray, width: int, height: int) -> np.ndarray:
    resized = cv2.resize(
        mask.astype(np.uint8) * 255,
        (width, height),
        interpolation=cv2.INTER_LINEAR,
    )
    blurred = cv2.GaussianBlur(resized, (0, 0), 1.0)
    return np.clip(
        (blurred.astype(np.float32) - 12) * 255 / 231,
        0,
        255,
    ).astype(np.uint8)


def apply_alpha(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    return np.dstack((rgb, alpha))


def load_rgb(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGB"))


def scale_point_640(
    point: tuple[float, float],
    width: int,
    height: int,
) -> tuple[float, float]:
    return (
        point[0] * width / WORK_SIZE,
        point[1] * height / WORK_SIZE,
    )


def radial_extent(alpha: np.ndarray, pivot: tuple[float, float]) -> float:
    ys, xs = np.nonzero(alpha > 24)
    assert len(xs) > 0, "透明化后没有主体像素"
    distances = np.hypot(xs - pivot[0], ys - pivot[1])
    return float(distances.max())


def rotate_about_pivot(
    rgba: np.ndarray,
    pivot: tuple[float, float],
    counterclockwise_degrees: float,
    scale: float,
) -> Image.Image:
    premultiplied = rgba.astype(np.float32)
    alpha = premultiplied[:, :, 3:4] / 255.0
    premultiplied[:, :, :3] *= alpha
    transform = cv2.getRotationMatrix2D(
        pivot,
        counterclockwise_degrees,
        scale,
    )
    transform[0, 2] += FRAME_SIZE / 2 - pivot[0]
    transform[1, 2] += FRAME_SIZE / 2 - pivot[1]
    rotated = cv2.warpAffine(
        premultiplied,
        transform,
        (FRAME_SIZE, FRAME_SIZE),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0, 0, 0, 0),
    )
    prune_alpha_components(rotated, 64)
    rotated_alpha = rotated[:, :, 3:4] / 255.0
    visible = rotated_alpha[:, :, 0] > 0.001
    rotated[:, :, :3][visible] /= rotated_alpha[visible]
    rotated[:, :, :3] = np.clip(rotated[:, :, :3], 0, 255)
    return Image.fromarray(
        np.clip(rotated, 0, 255).astype(np.uint8),
        mode="RGBA",
    )


def prune_alpha_components(rgba: np.ndarray, minimum_area: int) -> None:
    visible = (rgba[:, :, 3] > 16).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(visible, 8)
    for index in range(1, count):
        if stats[index, cv2.CC_STAT_AREA] < minimum_area:
            rgba[labels == index] = 0


def write_weapon_preview(
    frame: Image.Image,
    muzzle_offset: dict,
    output: Path,
) -> None:
    preview = Image.new("RGB", (FRAME_SIZE, FRAME_SIZE), (16, 23, 34))
    preview.paste(frame, (0, 0), frame)
    draw = ImageDraw.Draw(preview)
    pivot_x = FRAME_SIZE / 2
    pivot_y = FRAME_SIZE / 2
    muzzle_x = pivot_x + muzzle_offset["x"]
    muzzle_y = pivot_y - muzzle_offset["y"]
    draw.line(
        (pivot_x, pivot_y, muzzle_x, muzzle_y),
        fill=(255, 198, 86),
        width=2,
    )
    draw.ellipse(
        (pivot_x - 5, pivot_y - 5, pivot_x + 5, pivot_y + 5),
        outline=(255, 70, 70),
        width=2,
    )
    draw.ellipse(
        (muzzle_x - 4, muzzle_y - 4, muzzle_x + 4, muzzle_y + 4),
        outline=(70, 240, 255),
        width=2,
    )
    preview.save(output, quality=93, subsampling=0)


def keep_components(mask: np.ndarray, minimum_area: int) -> np.ndarray:
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    result = np.zeros_like(mask)
    for index in range(1, count):
        if stats[index, cv2.CC_STAT_AREA] >= minimum_area:
            result[labels == index] = 1
    return result


def largest_component(mask: np.ndarray) -> np.ndarray:
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    if count <= 1:
        raise ValueError("无法识别前景主体")
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return (labels == largest).astype(np.uint8)


def fill_small_holes(mask: np.ndarray, maximum_area: int) -> None:
    inverse = (mask == 0).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(inverse, 8)
    border_labels = (
        set(labels[0, :].tolist())
        | set(labels[-1, :].tolist())
        | set(labels[:, 0].tolist())
        | set(labels[:, -1].tolist())
    )
    border_labels.discard(0)
    for index in range(1, count):
        if (
            index not in border_labels
            and stats[index, cv2.CC_STAT_AREA] < maximum_area
        ):
            mask[labels == index] = 1


def ellipse(size: int) -> np.ndarray:
    return cv2.getStructuringElement(
        cv2.MORPH_ELLIPSE,
        (size, size),
    )


def ensure_directory_metas(output_root: Path) -> None:
    directory = output_root
    while directory != UI_ROOT:
        meta_path = directory.with_name(directory.name + ".meta")
        if not meta_path.exists():
            write_directory_meta(directory)
        directory = directory.parent


def write_directory_meta(path: Path) -> None:
    relative = path.relative_to(PROJECT_ROOT).as_posix()
    meta = {
        "ver": "1.2.0",
        "importer": "directory",
        "imported": True,
        "uuid": str(uuid.uuid5(UUID_NAMESPACE, f"directory:{relative}")),
        "files": [],
        "subMetas": {},
        "userData": {},
    }
    path.with_name(path.name + ".meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def write_sprite_meta(
    path: Path,
    width: int,
    height: int,
    pivot_x: float,
    pivot_y: float,
) -> None:
    relative = path.relative_to(PROJECT_ROOT).as_posix()
    image_uuid = str(uuid.uuid5(UUID_NAMESPACE, relative))
    meta = {
        "ver": "1.0.27",
        "importer": "image",
        "imported": True,
        "uuid": image_uuid,
        "files": [".json", ".png"],
        "subMetas": {
            "6c48a": {
                "importer": "texture",
                "uuid": f"{image_uuid}@6c48a",
                "displayName": path.stem,
                "id": "6c48a",
                "name": "texture",
                "userData": {
                    "wrapModeS": "clamp-to-edge",
                    "wrapModeT": "clamp-to-edge",
                    "imageUuidOrDatabaseUri": image_uuid,
                    "isUuid": True,
                    "visible": False,
                    "minfilter": "linear",
                    "magfilter": "linear",
                    "mipfilter": "none",
                    "anisotropy": 0,
                },
                "ver": "1.0.22",
                "imported": True,
                "files": [".json"],
                "subMetas": {},
            },
            "f9941": {
                "importer": "sprite-frame",
                "uuid": f"{image_uuid}@f9941",
                "displayName": path.stem,
                "id": "f9941",
                "name": "spriteFrame",
                "userData": {
                    "trimThreshold": 1,
                    "rotated": False,
                    "offsetX": 0,
                    "offsetY": 0,
                    "trimX": 0,
                    "trimY": 0,
                    "width": width,
                    "height": height,
                    "rawWidth": width,
                    "rawHeight": height,
                    "borderTop": 0,
                    "borderBottom": 0,
                    "borderLeft": 0,
                    "borderRight": 0,
                    "packable": True,
                    "pixelsToUnit": 100,
                    "pivotX": round(pivot_x, 6),
                    "pivotY": round(pivot_y, 6),
                    "meshType": 0,
                    "vertices": {
                        "rawPosition": [
                            -width / 2,
                            -height / 2,
                            0,
                            width / 2,
                            -height / 2,
                            0,
                            -width / 2,
                            height / 2,
                            0,
                            width / 2,
                            height / 2,
                            0,
                        ],
                        "indexes": [0, 1, 2, 2, 1, 3],
                        "uv": [0, height, width, height, 0, 0, width, 0],
                        "nuv": [0, 0, 1, 0, 0, 1, 1, 1],
                        "minPos": [-width / 2, -height / 2, 0],
                        "maxPos": [width / 2, height / 2, 0],
                    },
                    "isUuid": True,
                    "imageUuidOrDatabaseUri": f"{image_uuid}@6c48a",
                    "atlasUuid": "",
                    "trimType": "custom",
                },
                "ver": "1.0.12",
                "imported": True,
                "files": [".json"],
                "subMetas": {},
            },
        },
        "userData": {
            "type": "sprite-frame",
            "fixAlphaTransparencyArtifacts": False,
            "hasAlpha": True,
            "redirect": f"{image_uuid}@6c48a",
        },
    }
    path.with_name(path.name + ".meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
