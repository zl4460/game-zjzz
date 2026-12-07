#!/usr/bin/env python3
"""Build the review board for Holopix's official top-down map generator."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[2] / 'holopix_sessions'
OUTPUT = ROOT / 'p0_highway_checkpoint_official_topdown_comparison.png'
FONT_PATH = Path('/System/Library/Fonts/PingFang.ttc')
BG = '#10161b'
PANEL = '#192229'
PANEL_BORDER = '#344650'
TEXT = '#edf2f3'
MUTED = '#9daeb5'
BLUE = '#62b6d4'
ORANGE = '#e6a04a'
GREEN = '#73c49a'


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_PATH), size)


def fit(image: Image.Image, width: int, height: int) -> Image.Image:
    return ImageOps.fit(
        image.convert('RGB'),
        (width, height),
        method=Image.Resampling.LANCZOS,
        centering=(0.5, 0.5),
    )


def rounded_panel(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int]) -> None:
    draw.rounded_rectangle(box, radius=14, fill=PANEL, outline=PANEL_BORDER, width=2)


def paste_card(
    canvas: Image.Image,
    image_path: Path,
    box: tuple[int, int, int, int],
    code: str,
    title: str,
    detail: str,
    accent: str,
) -> None:
    draw = ImageDraw.Draw(canvas)
    left, top, right, bottom = box
    rounded_panel(draw, box)
    draw.rounded_rectangle((left + 18, top + 16, left + 18 + 72, top + 48), radius=7, fill=accent)
    draw.text((left + 31, top + 19), code, font=font(18), fill=BG)
    draw.text((left + 104, top + 14), title, font=font(25), fill=TEXT)
    draw.text((left + 104, top + 43), detail, font=font(15), fill=MUTED)
    image = fit(Image.open(image_path), right - left - 32, bottom - top - 94)
    canvas.paste(image, (left + 16, top + 78))


def main() -> None:
    canvas = Image.new('RGB', (1600, 1120), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (48, 34),
        'P0 公路检查站 · 官方俯视地图生成器对比',
        font=font(38),
        fill=TEXT,
    )
    draw.text(
        (50, 84),
        'Holopix 官方模板 · V3 · 超清 4K · 16:9 · 输入图 60 KB · 两组 4096×2304 结果',
        font=font(18),
        fill=MUTED,
    )
    draw.rounded_rectangle((1292, 37, 1550, 80), radius=20, fill='#1c342b', outline='#3f6c58')
    draw.text((1321, 46), '官方流程验证通过', font=font(18), fill=GREEN)

    paste_card(
        canvas,
        ROOT / 'p0_highway_checkpoint_topdown_input.png',
        (40, 128, 780, 558),
        '输入',
        '2D 平面布局',
        '主路、侧翼、检查站、撤离区、水渠',
        BLUE,
    )
    paste_card(
        canvas,
        ROOT / 'p0_highway_checkpoint_official_topdown_a.png',
        (820, 128, 1560, 558),
        'A',
        '官方 45° 俯视结果',
        '建筑体块完整，道路层级和光照更明确',
        ORANGE,
    )
    paste_card(
        canvas,
        ROOT / 'p0_highway_checkpoint_official_topdown_b.png',
        (40, 582, 780, 1012),
        'B',
        '官方第二变体',
        '相机更高、空地更多，建筑略平',
        GREEN,
    )

    analysis = (820, 582, 1560, 1012)
    rounded_panel(draw, analysis)
    draw.text((850, 609), '评审结论', font=font(28), fill=TEXT)
    draw.line((850, 650, 1530, 650), fill=PANEL_BORDER, width=2)
    lines = [
        ('A', '优先候选：45° 等距感完整，仓库、检查站和撤离区辨识度最高。', ORANGE),
        ('B', '备用候选：战斗空地更充足，但建筑体块和道路高差偏弱。', GREEN),
        ('共同', '主路、左侧侧翼、右侧水渠和右上撤离区均被保留。', BLUE),
        ('共同', '画面无文字、UI、水印和可玩单位，可直接作为视觉底图。', BLUE),
        ('风险', '建筑与道路交接处仍有轻微漂移，后续需按对象层重新校正。', '#d98a8a'),
    ]
    y = 675
    for label, body, color in lines:
        draw.rounded_rectangle((850, y, 930, y + 34), radius=8, fill=color)
        label_box = draw.textbbox((0, 0), label, font=font(16))
        label_width = label_box[2] - label_box[0]
        draw.text((890 - label_width / 2, y + 7), label, font=font(16), fill=BG)
        draw.multiline_text(
            (950, y + 3),
            body,
            font=font(18),
            fill=TEXT,
            spacing=6,
        )
        y += 64

    draw.text(
        (48, 1062),
        '输入：p0_highway_checkpoint_topdown_input.png   '
        '结果：p0_highway_checkpoint_official_topdown_a/b.png',
        font=font(15),
        fill=MUTED,
    )
    canvas.save(OUTPUT, optimize=True)
    print(OUTPUT)


if __name__ == '__main__':
    main()
