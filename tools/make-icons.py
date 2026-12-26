#!/usr/bin/env python3
"""Генерирует иконки расширения в стиле Monochrome (тёмный квадрат + белый глиф)."""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
SIZES = (16, 32, 48, 128)
S = 1024  # рисуем в большом размере и уменьшаем


def rounded_line(draw: ImageDraw.ImageDraw, x0: int, y0: int, x1: int, y1: int, width: int, fill) -> None:
    draw.rounded_rectangle((x0, y0, x1, y1), radius=(y1 - y0) // 2, fill=fill)


def make_master() -> Image.Image:
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # Фон: скруглённый квадрат с тонкой светлой обводкой
    d.rounded_rectangle((36, 36, S - 36, S - 36), radius=220, fill=(14, 14, 14, 255),
                        outline=(240, 240, 240, 235), width=26)

    white = (245, 245, 245, 255)
    # Левая колонка ссылок
    for i, y in enumerate((300, 440, 580, 720)):
        rounded_line(d, 170, y, 170 + (210 if i == 0 else 160 if i == 1 else 130), y + 58, 58, white)

    # Часы справа сверху
    cx, cy, r = 690, 430, 156
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=white, width=42)
    d.line((cx, cy, cx, cy - 88), fill=white, width=42)
    d.line((cx, cy, cx + 70, cy + 44), fill=white, width=42)
    for end in ("—", "—"):
        pass
    # Закругления концов стрелок
    for (px, py) in ((cx, cy - 88), (cx + 70, cy + 44)):
        d.ellipse((px - 21, py - 21, px + 21, py + 21), fill=white)
    d.ellipse((cx - 30, cy - 30, cx + 30, cy + 30), fill=white)

    # Погода: солнце/облако внизу справа — маленькая облачная линия
    rounded_line(d, 560, 740, 950, 800, 60, white)
    rounded_line(d, 680, 860, 950, 920, 60, (154, 154, 154, 255))

    return im


def main() -> None:
    OUT.mkdir(exist_ok=True)
    master = make_master()
    for size in SIZES:
        master.resize((size, size), Image.Resampling.LANCZOS).save(OUT / f"icon{size}.png")
    print("Иконки готовы:", ", ".join(f"icon{s}.png" for s in SIZES))


if __name__ == "__main__":
    main()
