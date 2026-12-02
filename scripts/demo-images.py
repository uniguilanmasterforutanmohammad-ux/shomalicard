#!/usr/bin/env python3
"""Generate placeholder artwork for the demo businesses.

Usage: scripts/demo-images.py <output-dir>

Creates one folder per demo business with a logo, a cover and two gallery
images. Text is rendered with Vazirmatn so Persian shaping is correct.
"""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT_DIR = Path("/usr/share/fonts/truetype/vazirmatn")
FONT_BLACK = FONT_DIR / "Vazirmatn-Black.ttf"
FONT_BOLD = FONT_DIR / "Vazirmatn-Bold.ttf"
FONT_MEDIUM = FONT_DIR / "Vazirmatn-Medium.ttf"

BUSINESSES = [
    {
        "slug": "cafe-saheli-chalus",
        "name": "کافه ساحلی چالوس",
        "tagline": "قهوه تازه با منظره دریا",
        "initial": "ک",
        "colors": ("#0b3d3a", "#0f766e", "#2dd4bf"),
        "accent": "#fbbf24",
        "captions": ["فضای باز روبه‌دریا", "قهوهٔ دمی و کیک خانگی"],
    },
    {
        "slug": "restaurant-aftab-sari",
        "name": "رستوران آفتاب ساری",
        "tagline": "غذای محلی مازندران",
        "initial": "ر",
        "colors": ("#5a1e05", "#c2410c", "#fb923c"),
        "accent": "#fde68a",
        "captions": ["تراس خانوادگی", "صبحانهٔ محلی شمالی"],
    },
    {
        "slug": "saloon-nila-babol",
        "name": "سالن زیبایی نیلا",
        "tagline": "زیبایی و آرایش حرفه‌ای",
        "initial": "ن",
        "colors": ("#4a0d33", "#be185d", "#f472b6"),
        "accent": "#fbcfe8",
        "captions": ["میکاپ عروس", "مراقبت از پوست"],
    },
    {
        "slug": "handicraft-ramsar",
        "name": "فروشگاه صنایع دستی رامسر",
        "tagline": "هنر دست شمالی‌ها",
        "initial": "ص",
        "colors": ("#111c4e", "#1d4ed8", "#60a5fa"),
        "accent": "#bfdbfe",
        "captions": ["حصیربافی و چادرشب", "سوغات دست‌ساز"],
    },
]


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def vertical_gradient(width: int, height: int, top: str, bottom: str) -> Image.Image:
    ramp = Image.new("L", (1, height))
    for y in range(height):
        ramp.putpixel((0, y), int(255 * y / max(height - 1, 1)))
    ramp = ramp.resize((width, height))
    return Image.composite(
        Image.new("RGB", (width, height), hex_rgb(bottom)),
        Image.new("RGB", (width, height), hex_rgb(top)),
        ramp,
    )


def glow(size: tuple[int, int], center: tuple[int, int], radius: int, color: str, alpha: int) -> Image.Image:
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    r, g, b = hex_rgb(color)
    draw.ellipse(
        (center[0] - radius, center[1] - radius, center[0] + radius, center[1] + radius),
        fill=(r, g, b, alpha),
    )
    return layer.filter(ImageFilter.GaussianBlur(radius * 0.35))


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def rtl_text(draw, xy, text, fnt, fill, anchor="ra"):
    draw.text(xy, text, font=fnt, fill=fill, anchor=anchor, direction="rtl", language="fa")


def make_cover(spec: dict, size=(1600, 900)) -> Image.Image:
    width, height = size
    top, mid, bottom = spec["colors"]
    image = vertical_gradient(width, height, top, mid)
    image = Image.alpha_composite(image.convert("RGBA"), glow(size, (width - 260, 140), 420, bottom, 90))
    image = Image.alpha_composite(image.convert("RGBA"), glow(size, (240, height - 120), 380, spec["accent"], 45))

    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle(
        (width - 620, height - 210, width - 80, height - 120),
        radius=45,
        fill=(255, 255, 255, 28),
        outline=(255, 255, 255, 60),
        width=2,
    )
    rtl_text(draw, (width - 350, height - 165), spec["tagline"], font(FONT_MEDIUM, 42), "#ffffff")
    rtl_text(draw, (width - 80, 120), spec["name"], font(FONT_BLACK, 104), "#ffffff")
    rtl_text(draw, (width - 84, 260), "شمالی‌کارد | کارت ویزیت دیجیتال", font(FONT_MEDIUM, 34), "#ffffffcc")

    draw.rounded_rectangle((80, 80, 320, 150), radius=35, fill=(255, 255, 255, 34))
    rtl_text(draw, (200, 115), "نمونهٔ آزمایشی", font(FONT_MEDIUM, 32), "#ffffff", anchor="mm")
    return image.convert("RGB")


def make_logo(spec: dict, size=512) -> Image.Image:
    top, mid, bottom = spec["colors"]
    image = vertical_gradient(size, size, mid, top).convert("RGBA")
    image = Image.alpha_composite(image, glow((size, size), (size - 90, 90), 210, bottom, 120))

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=110, fill=255)
    image.putalpha(mask)

    draw = ImageDraw.Draw(image)
    draw.ellipse((size * 0.18, size * 0.18, size * 0.82, size * 0.82), outline=(255, 255, 255, 70), width=6)
    rtl_text(draw, (size / 2, size / 2 - 10), spec["initial"], font(FONT_BLACK, 230), "#ffffff", anchor="mm")
    return image


def make_gallery(spec: dict, caption: str, index: int, size=(1200, 900)) -> Image.Image:
    width, height = size
    top, mid, bottom = spec["colors"]
    image = vertical_gradient(width, height, mid, top).convert("RGBA")
    image = Image.alpha_composite(image, glow(size, (width - 200, 180), 330, bottom, 110))
    image = Image.alpha_composite(image, glow(size, (200, height - 160), 300, spec["accent"], 55))

    draw = ImageDraw.Draw(image)
    for i in range(5):
        radius = 70 + i * 26
        cx = 200 + int(math.cos(i * 1.1) * 40)
        cy = 260 + i * 90
        draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), outline=(255, 255, 255, 30), width=2)

    draw.rounded_rectangle((70, height - 190, width - 70, height - 70), radius=40, fill=(0, 0, 0, 70))
    rtl_text(draw, (width - 110, height - 130), caption, font(FONT_BOLD, 54), "#ffffff")
    rtl_text(draw, (width - 110, height - 175), f"تصویر {index}", font(FONT_MEDIUM, 30), "#ffffffb0")
    return image.convert("RGB")


def main() -> None:
    if len(sys.argv) != 2:
        print("usage: demo-images.py <output-dir>", file=sys.stderr)
        raise SystemExit(1)

    out = Path(sys.argv[1])
    for spec in BUSINESSES:
        folder = out / spec["slug"]
        folder.mkdir(parents=True, exist_ok=True)
        make_cover(spec).save(folder / "cover.png", optimize=True)
        make_logo(spec).save(folder / "logo.png", optimize=True)
        for index, caption in enumerate(spec["captions"], start=1):
            make_gallery(spec, caption, index).save(folder / f"gallery-{index}.png", optimize=True)
        print(f"generated {folder}")


if __name__ == "__main__":
    main()
