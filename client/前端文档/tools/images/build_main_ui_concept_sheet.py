#!/usr/bin/env python3
"""Build the four-up sheet for the official-template main UI concepts."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[3] / "前端文档/main_ui_concept_v1"
NAMES = (
    "01-holo-command-main-hub.png",
    "02-wasteland-base-overview.png",
    "03-arena-command-center.png",
    "04-black-gold-war-room.png",
)
LABELS = (
    "A  HOLO COMMAND",
    "B  WASTELAND BASE",
    "C  ARENA COMMAND",
    "D  BLACK GOLD WAR ROOM",
)
CELL = (800, 450)
GAP = 12


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ):
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def main() -> None:
    sheet = Image.new("RGB", (CELL[0] * 2 + GAP, CELL[1] * 2 + GAP), (6, 10, 16))
    draw = ImageDraw.Draw(sheet)
    label_font = font(30)
    for index, (name, label) in enumerate(zip(NAMES, LABELS)):
        image = Image.open(ROOT / name).convert("RGB")
        cell = ImageOps.fit(image, CELL, Image.Resampling.LANCZOS)
        x = (index % 2) * (CELL[0] + GAP)
        y = (index // 2) * (CELL[1] + GAP)
        sheet.paste(cell, (x, y))
        draw.rectangle((x + 16, y + 16, x + 390, y + 62), fill=(3, 10, 18))
        draw.text((x + 30, y + 22), label, fill=(255, 196, 92), font=label_font)
    output = ROOT / "concept-sheet.png"
    sheet.save(output, quality=92, optimize=True)
    print(output)


if __name__ == "__main__":
    main()
