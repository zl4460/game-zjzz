#!/usr/bin/env python3
"""Write cropped texture layout metadata into WarTest animation configs."""

from __future__ import annotations

import json
from pathlib import Path


SCRIPT_PATH = Path(__file__).resolve()
RESOURCE_ROOT = SCRIPT_PATH.parents[3] / "Zjzz/assets/resources/ui"

CONFIGS = (
    ("hero", "hero_animations.json", "static"),
    ("soldier", "soldier_animations.json", "indexed"),
    ("bullet", "bullet_animations.json", "indexed"),
    ("bullet_effect", "bullet_effect_animations.json", "indexed"),
)

ORIGINAL_CROPS = {
    "chiyan_enemy1_boss_0": (192, 192, 0, 28),
    "xiongying_enemy0_aux_0": (128, 128, 22, 12),
    "xiongying_enemy0_core_0": (128, 128, 54, 48),
    "xiongying_enemy0_lower_0": (128, 128, 0, 56),
    "xiongying_enemy0_primary_0": (128, 128, 60, 31),
    "xiongying_enemy0_secondary_0": (128, 128, 4, 31),
    "xiongying_enemy0_shadow_0": (64, 32, 4, 8),
    "xiongying_enemy0_upper_0": (128, 128, 24, 29),
    "xiongying_enemy1_aux_0": (128, 128, 22, 12),
    "xiongying_enemy1_core_0": (128, 128, 54, 48),
    "xiongying_enemy1_lower_0": (128, 128, 0, 56),
    "xiongying_enemy1_primary_0": (128, 128, 60, 31),
    "xiongying_enemy1_secondary_0": (128, 128, 4, 31),
    "xiongying_enemy1_upper_0": (128, 128, 24, 29),
    "bingqi_enemy0": (64, 64, 2, 2),
    "bingti_enemy0": (64, 64, 6, 8),
    "daodan_enemy0": (64, 64, 0, 0),
    "daodan_enemy1": (64, 64, 0, 0),
    "jiguang_enemy0": (64, 64, 0, 9),
    "jiguang_enemy1": (64, 64, 0, 9),
    "jinzhan_enemy0": (64, 64, 0, 17),
    "jinzhan_enemy1": (64, 64, 0, 17),
    "tuji_enemy0": (64, 64, 0, 6),
    "tuji_enemy1": (64, 64, 0, 6),
    "yuancheng_enemy0": (64, 64, 0, 6),
    "yuancheng_enemy1": (64, 64, 0, 6),
    "zhongpao_enemy0": (64, 64, 0, 3),
    "zhongpao_enemy1": (64, 64, 0, 3),
    "zhongxing_enemy0": (64, 64, 0, 17),
    "zhongxing_enemy1": (64, 64, 0, 17),
    "bullet_enemy0": (128, 64, 38, 13),
    "bullet_enemy1": (128, 64, 38, 13),
    "energy_enemy0": (128, 64, 44, 6),
    "energy_enemy1": (128, 64, 44, 6),
    "flame_enemy0": (128, 64, 43, 3),
    "flame_enemy1": (128, 64, 43, 3),
    "laser_enemy0": (128, 64, 45, 4),
    "laser_enemy1": (128, 64, 45, 4),
    "missile_enemy0": (128, 64, 40, 14),
    "missile_enemy1": (128, 64, 40, 14),
    "shell_enemy0": (128, 64, 39, 18),
    "shell_enemy1": (128, 64, 39, 18),
    "glow_enemy0": (64, 64, 2, 2),
    "glow_enemy1": (64, 64, 2, 2),
}
for effect in ("bullet", "shell", "missile", "laser", "energy", "flame"):
    ORIGINAL_CROPS[f"hit_{effect}_enemy0"] = (128, 64, 42, 0)
    ORIGINAL_CROPS[f"hit_{effect}_enemy1"] = (128, 64, 42, 0)


def layout_for(folder: Path, key: str, frame_mode: str, frame: int) -> dict:
    stem = key if frame_mode == "static" else f"{key}_{frame}"
    meta = json.loads((folder / f"{stem}.png.meta").read_text(encoding="utf-8"))
    data = meta["subMetas"]["f9941"]["userData"]
    source_width, source_height, left, top = ORIGINAL_CROPS[key]
    width = data["width"]
    height = data["height"]
    return {
        "width": width,
        "height": height,
        "sourceWidth": source_width,
        "sourceHeight": source_height,
        "offsetX": left + width / 2 - source_width / 2,
        "offsetY": (source_height - height) / 2 - top,
    }


def main() -> None:
    for folder_name, config_name, frame_mode in CONFIGS:
        folder = RESOURCE_ROOT / folder_name
        config_path = folder / config_name
        config = json.loads(config_path.read_text(encoding="utf-8"))
        for key, entry in config["animations"].items():
            frames = sorted({
                frame
                for clip in entry["states"].values()
                for frame in clip["frames"]
            })
            entry["textures"] = {
                str(frame): layout_for(folder, key, frame_mode, frame)
                for frame in frames
            }
        config_path.write_text(
            json.dumps(config, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(f"更新动画裁切布局：{config_path}")


if __name__ == "__main__":
    main()
