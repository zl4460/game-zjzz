#!/usr/bin/env python3
"""Migrate WarTest sprites into named atlas folders with trimmed transparent margins."""

from __future__ import annotations

import json
import shutil
import uuid
from pathlib import Path

from PIL import Image


SCRIPT_PATH = Path(__file__).resolve()
DOC_ROOT = SCRIPT_PATH.parents[2]
RESOURCE_ROOT = SCRIPT_PATH.parents[3] / "Zjzz/assets/resources/ui"
PUBLIC_ROOT = RESOURCE_ROOT / "public"
NAMESPACE = uuid.UUID("b81d1ed2-7a09-48f3-b4ac-8e0c172f0b0d")
TRIM_MARGIN = 2

HERO_PARTS = (
    ("mech_lower", "xiongying", "lower"),
    ("mech_upper", "xiongying", "upper"),
    ("mech_core", "xiongying", "core"),
    ("mech_primary", "xiongying", "primary"),
    ("mech_secondary", "xiongying", "secondary"),
    ("mech_aux", "xiongying", "aux"),
    ("mech_shadow", "xiongying", "shadow"),
)

SOLDIERS = (
    ("minion_assault", "tuji"),
    ("minion_cannon", "zhongpao"),
    ("minion_missile", "daodan"),
    ("minion_laser", "jiguang"),
    ("minion_melee", "jinzhan"),
    ("minion_ranged", "yuancheng"),
    ("minion_tank", "zhongxing"),
    ("minion_body", "bingti"),
    ("minion_weapon", "bingqi"),
)

BULLETS = ("bullet", "shell", "missile", "laser", "energy", "flame")
EFFECTS = ("bullet", "shell", "missile", "laser", "energy", "flame")


def crop_with_margin(image: Image.Image, margin: int = TRIM_MARGIN) -> tuple[Image.Image, tuple[int, int, int, int]]:
    bounds = image.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError("图片没有可见像素")
    left, top, right, bottom = bounds
    crop_rect = (
        max(0, left - margin),
        max(0, top - margin),
        min(image.width, right + margin),
        min(image.height, bottom + margin),
    )
    return image.crop(crop_rect), crop_rect


def update_sprite_meta(
    source_meta: Path,
    destination_meta: Path,
    name: str,
    raw_size: tuple[int, int],
    crop_rect: tuple[int, int, int, int],
    *,
    reassign_uuid: bool = False,
) -> None:
    meta = json.loads(source_meta.read_text(encoding="utf-8"))
    if reassign_uuid:
        asset_uuid = str(uuid.uuid5(NAMESPACE, f"sprite:{name}"))
        meta["uuid"] = asset_uuid
        meta["subMetas"]["6c48a"]["uuid"] = f"{asset_uuid}@6c48a"
        meta["subMetas"]["f9941"]["uuid"] = f"{asset_uuid}@f9941"
        meta["subMetas"]["6c48a"]["userData"]["imageUuidOrDatabaseUri"] = asset_uuid
        meta["subMetas"]["f9941"]["userData"]["imageUuidOrDatabaseUri"] = (
            f"{asset_uuid}@6c48a"
        )
        meta["userData"]["redirect"] = f"{asset_uuid}@6c48a"
    left, top, right, bottom = crop_rect
    width = right - left
    height = bottom - top
    raw_width, raw_height = raw_size
    offset_x = left + width / 2 - raw_width / 2
    offset_y = (raw_height - height) / 2 - top

    meta["subMetas"]["6c48a"]["displayName"] = name
    sprite = meta["subMetas"]["f9941"]
    sprite["displayName"] = name
    data = sprite["userData"]
    data.update({
        "importer": "sprite-frame",
        "trimType": "custom",
        "trimThreshold": 1,
        "rotated": False,
        "offsetX": offset_x,
        "offsetY": offset_y,
        "trimX": 0,
        "trimY": 0,
        "width": width,
        "height": height,
        "rawWidth": raw_width,
        "rawHeight": raw_height,
        "imageUuidOrDatabaseUri": meta["subMetas"]["6c48a"]["uuid"],
        "packable": True,
        "pixelsToUnit": 100,
        "pivotX": 0.5,
        "pivotY": 0.5,
        "meshType": 0,
        "isUuid": True,
        "atlasUuid": "",
    })
    data["vertices"]["rawPosition"] = [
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
    ]
    data["vertices"]["uv"] = [0, height, width, height, 0, 0, width, 0]
    data["vertices"]["minPos"] = [-width / 2, -height / 2, 0]
    data["vertices"]["maxPos"] = [width / 2, height / 2, 0]
    destination_meta.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def migrate_sprite(
    source: Path,
    destination_stem: str,
    *,
    reassign_uuid: bool = False,
) -> str:
    destination_dir = destination_stem.parent
    destination_dir.mkdir(parents=True, exist_ok=True)
    image = Image.open(source).convert("RGBA")
    cropped, crop_rect = crop_with_margin(image)
    output = destination_dir / f"{destination_stem.name}.png"
    output_meta = destination_dir / f"{destination_stem.name}.png.meta"
    cropped.save(output, optimize=True)
    update_sprite_meta(
        source.with_suffix(".png.meta"),
        output_meta,
        destination_stem.name,
        image.size,
        crop_rect,
        reassign_uuid=reassign_uuid,
    )
    return destination_stem.name


def copy_sprite(source: Path, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, destination)
    shutil.copy2(source.with_suffix(".png.meta"), destination.with_suffix(".png.meta"))


def write_auto_atlas(folder: Path, atlas_name: str) -> None:
    pac = folder / f"{atlas_name}.pac"
    pac.write_text('{\n    "__type__": "cc.AutoAtlas"\n}', encoding="utf-8")
    meta = {
        "ver": "1.0.8",
        "importer": "auto-atlas",
        "imported": True,
        "uuid": str(uuid.uuid5(NAMESPACE, f"atlas:{atlas_name}:{folder}")),
        "files": [".json"],
        "subMetas": {},
        "userData": {
            "maxWidth": 2048,
            "maxHeight": 2048,
            "padding": 2,
            "allowRotation": False,
            "forceSquared": False,
            "powerOfTwo": False,
            "algorithm": "MaxRects",
            "format": "png",
            "quality": 85,
            "contourBleed": True,
            "paddingBleed": True,
            "filterUnused": True,
            "removeTextureInBundle": False,
            "removeImageInBundle": False,
            "removeSpriteAtlasInBundle": False,
            "compressSettings": {},
            "textureSetting": {
                "wrapModeS": "clamp-to-edge",
                "wrapModeT": "clamp-to-edge",
                "minfilter": "linear",
                "magfilter": "linear",
                "mipfilter": "none",
                "anisotropy": 0,
            },
        },
    }
    pac.with_suffix(".pac.meta").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def frame_states(fps: int) -> dict:
    return {
        "idle": {"frames": [0], "fps": fps, "loop": True},
        "move": {"frames": [0], "fps": fps, "loop": True},
        "attack": {"frames": [0], "fps": fps, "loop": False},
    }


def texture_layout(folder: Path, key: str, frame_mode: str) -> dict:
    stem = key if frame_mode == "static" else f"{key}_0"
    meta = json.loads((folder / f"{stem}.png.meta").read_text(encoding="utf-8"))
    data = meta["subMetas"]["f9941"]["userData"]
    return {
        "width": data["width"],
        "height": data["height"],
        "sourceWidth": data["rawWidth"],
        "sourceHeight": data["rawHeight"],
        "offsetX": data["offsetX"],
        "offsetY": data["offsetY"],
    }


def write_animation_config(folder: Path, filename: str, frame_mode: str, keys: list[str], fps: int) -> None:
    payload = {
        "version": "1.0.0",
        "defaultState": "idle",
        "frameMode": frame_mode,
        "animations": {
            key: {
                "textures": {
                    "0": texture_layout(folder, key, frame_mode),
                },
                "states": frame_states(fps),
            }
            for key in sorted(keys)
        },
    }
    (folder / filename).write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    hero_root = RESOURCE_ROOT / "hero"
    soldier_root = RESOURCE_ROOT / "soldier"
    bullet_root = RESOURCE_ROOT / "bullet"
    effect_root = RESOURCE_ROOT / "bullet_effect"
    for folder in (PUBLIC_ROOT, hero_root, soldier_root, bullet_root, effect_root):
        folder.mkdir(parents=True, exist_ok=True)

    sources_to_remove: list[Path] = []
    hero_keys: list[str] = []
    for source_stem, hero_name, part in HERO_PARTS:
        for source_suffix, faction in (("", "enemy0"), ("_enemy", "enemy1")):
            source = PUBLIC_ROOT / f"{source_stem}{source_suffix}.png"
            if not source.exists():
                continue
            key = f"{hero_name}_{faction}_{part}_0"
            migrated = migrate_sprite(source, hero_root / key)
            hero_keys.append(migrated)
            sources_to_remove.extend((source, source.with_suffix(".png.meta")))

    boss_source = PUBLIC_ROOT / "boss_elite.png"
    boss_key = migrate_sprite(boss_source, hero_root / "chiyan_enemy1_boss_0")
    hero_keys.append(boss_key)
    sources_to_remove.extend((boss_source, boss_source.with_suffix(".png.meta")))

    soldier_keys: list[str] = []
    for source_stem, pinyin in SOLDIERS:
        for source_suffix, faction in (("", "enemy0"), ("_enemy", "enemy1")):
            source = PUBLIC_ROOT / f"{source_stem}{source_suffix}.png"
            if not source.exists():
                continue
            key = f"{pinyin}_{faction}"
            migrate_sprite(source, soldier_root / f"{key}_0")
            soldier_keys.append(key)
            sources_to_remove.extend((source, source.with_suffix(".png.meta")))

    bullet_keys: list[str] = []
    for name in BULLETS:
        for source_suffix, faction in (("", "enemy0"), ("_enemy", "enemy1")):
            source = PUBLIC_ROOT / f"fx_{name}{source_suffix}.png"
            key = f"{name}_{faction}"
            migrate_sprite(source, bullet_root / f"{key}_0")
            bullet_keys.append(key)
            sources_to_remove.extend((source, source.with_suffix(".png.meta")))

    effect_keys: list[str] = []
    for name in EFFECTS:
        for source_suffix, faction in (("", "enemy0"), ("_enemy", "enemy1")):
            source = PUBLIC_ROOT / f"hitfx_{name}{source_suffix}.png"
            key = f"hit_{name}_{faction}"
            migrate_sprite(source, effect_root / f"{key}_0")
            effect_keys.append(key)
            sources_to_remove.extend((source, source.with_suffix(".png.meta")))

    glow_source = PUBLIC_ROOT / "fx_glow.png"
    for faction in ("enemy0", "enemy1"):
        key = f"glow_{faction}"
        migrate_sprite(
            glow_source,
            effect_root / f"{key}_0",
            reassign_uuid=faction == "enemy1",
        )
        effect_keys.append(key)
    sources_to_remove.extend((glow_source, glow_source.with_suffix(".png.meta")))

    write_animation_config(hero_root, "hero_animations.json", "static", hero_keys, 8)
    write_animation_config(soldier_root, "soldier_animations.json", "indexed", soldier_keys, 8)
    write_animation_config(bullet_root, "bullet_animations.json", "indexed", bullet_keys, 12)
    write_animation_config(effect_root, "bullet_effect_animations.json", "indexed", effect_keys, 12)

    write_auto_atlas(PUBLIC_ROOT, "public")
    write_auto_atlas(hero_root, "hero")
    write_auto_atlas(soldier_root, "soldier")
    write_auto_atlas(bullet_root, "bullet")
    write_auto_atlas(effect_root, "bullet_effect")

    for source in sources_to_remove:
        if source.exists():
            source.unlink()

    print(f"主机甲资源 {len(hero_keys)} 张 -> {hero_root}")
    print(f"小兵资源 {len(soldier_keys)} 个动画键 -> {soldier_root}")
    print(f"子弹资源 {len(bullet_keys)} 个动画键 -> {bullet_root}")
    print(f"特效资源 {len(effect_keys)} 个动画键 -> {effect_root}")
    print("公开 UI 资源保留在 public，并分别建立独立 Auto Atlas")


if __name__ == "__main__":
    main()
