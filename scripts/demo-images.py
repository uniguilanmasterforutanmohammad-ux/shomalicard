#!/usr/bin/env python3
"""Generate artwork for the demo businesses.

Usage: scripts/demo-images.py <output-dir>

Reads ``scripts/demo-businesses.json`` and creates one folder per business with
a logo, cover, circular avatar and three gallery images. Text is rendered with
Vazirmatn so Persian shaping is correct.
"""

import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "demo-businesses.json"
FONT_DIR = Path("/usr/share/fonts/truetype/vazirmatn")
FONT_BLACK = FONT_DIR / "Vazirmatn-Black.ttf"
FONT_BOLD = FONT_DIR / "Vazirmatn-Bold.ttf"
FONT_MEDIUM = FONT_DIR / "Vazirmatn-Medium.ttf"


def hex_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def mix(a: str, b: str, amount: float) -> tuple[int, int, int]:
    ar, ag, ab = hex_rgb(a)
    br, bg, bb = hex_rgb(b)
    return (
        round(ar + (br - ar) * amount),
        round(ag + (bg - ag) * amount),
        round(ab + (bb - ab) * amount),
    )


def gradient(width: int, height: int, colors: list[str]) -> Image.Image:
    """Three-stop vertical gradient."""
    top, mid, bottom = colors
    image = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(image)
    for y in range(height):
        t = y / max(height - 1, 1)
        color = mix(top, mid, t * 2) if t < 0.5 else mix(mid, bottom, (t - 0.5) * 2)
        draw.line((0, y, width, y), fill=color)
    return image


def glow(size: tuple[int, int], center: tuple[int, int], radius: int, color: str, alpha: int) -> Image.Image:
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    r, g, b = hex_rgb(color)
    draw.ellipse(
        (center[0] - radius, center[1] - radius, center[0] + radius, center[1] + radius),
        fill=(r, g, b, alpha),
    )
    return layer.filter(ImageFilter.GaussianBlur(radius * 0.38))


def vignette(image: Image.Image, strength: int = 120) -> Image.Image:
    width, height = image.size
    mask = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse(
        (-width * 0.25, -height * 0.25, width * 1.25, height * 1.25),
        fill=255,
    )
    mask = mask.filter(ImageFilter.GaussianBlur(min(width, height) * 0.22))
    dark = Image.new("RGBA", (width, height), (0, 0, 0, strength))
    return Image.composite(image.convert("RGBA"), dark, mask)


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def rtl_text(draw, xy, text, fnt, fill, anchor="ra"):
    draw.text(xy, text, font=fnt, fill=fill, anchor=anchor, direction="rtl", language="fa")


def add_bokeh(image: Image.Image, spec: dict, count: int = 9) -> Image.Image:
    width, height = image.size
    colors = spec["colors"]
    accents = [colors[2], spec["accent"], colors[1]]
    layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
    for index in range(count):
        angle = index * 2.399963
        radius = min(width, height) * (0.05 + (index % 5) * 0.035)
        cx = int(width * (0.5 + 0.48 * math.cos(angle)))
        cy = int(height * (0.5 + 0.42 * math.sin(angle * 1.3)))
        color = accents[index % len(accents)]
        r, g, b = hex_rgb(color)
        draw = ImageDraw.Draw(layer)
        draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(r, g, b, 46))
    layer = layer.filter(ImageFilter.GaussianBlur(min(width, height) * 0.09))
    return Image.alpha_composite(image.convert("RGBA"), layer)


def make_cover(spec: dict, size=(1600, 900)) -> Image.Image:
    width, height = size
    art = spec["art"]
    image = gradient(width, height, art["colors"])
    image = add_bokeh(image, art)

    draw = ImageDraw.Draw(image)
    draw.polygon(
        [
            (width * 0.62, height),
            (width, height * 0.32),
            (width, height),
        ],
        fill=(*hex_rgb(art["accent"]), 26),
    )
    draw.polygon(
        [
            (0, height * 0.72),
            (width * 0.36, height),
            (0, height),
        ],
        fill=(255, 255, 255, 14),
    )

    draw.rounded_rectangle(
        (width - 760, height - 220, width - 90, height - 118),
        radius=50,
        fill=(255, 255, 255, 24),
        outline=(255, 255, 255, 54),
        width=2,
    )
    rtl_text(draw, (width - 425, height - 169), spec["tagline"], font(FONT_MEDIUM, 42), "#ffffff")
    rtl_text(draw, (width - 90, 110), spec["name"], font(FONT_BLACK, 96), "#ffffff")
    rtl_text(
        draw,
        (width - 94, 246),
        "شمالی‌کارد | کارت ویزیت دیجیتال",
        font(FONT_MEDIUM, 32),
        "#ffffffcc",
    )

    draw.rounded_rectangle((80, 80, 360, 148), radius=34, fill=(255, 255, 255, 30))
    rtl_text(draw, (220, 114), "نمونهٔ نمایشی", font(FONT_MEDIUM, 30), "#ffffff", anchor="mm")

    return vignette(image, 70).convert("RGB")


def make_logo(spec: dict, size=512) -> Image.Image:
    art = spec["art"]
    image = gradient(size, size, art["colors"]).convert("RGBA")
    image = add_bokeh(image, art, count=5)

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=118, fill=255)
    image.putalpha(mask)

    draw = ImageDraw.Draw(image)
    draw.ellipse(
        (size * 0.16, size * 0.16, size * 0.84, size * 0.84),
        outline=(255, 255, 255, 64),
        width=6,
    )
    draw.ellipse(
        (size * 0.27, size * 0.27, size * 0.73, size * 0.73),
        outline=(255, 255, 255, 28),
        width=2,
    )
    rtl_text(draw, (size / 2, size / 2 - 8), art["initial"], font(FONT_BLACK, 220), "#ffffff", anchor="mm")
    draw.ellipse(
        (size * 0.72, size * 0.2, size * 0.8, size * 0.28),
        fill=(*hex_rgb(art["accent"]), 220),
    )
    return image


def make_avatar(spec: dict, size=512) -> Image.Image:
    art = spec["art"]
    image = gradient(size, size, [art["colors"][1], art["colors"][2], art["colors"][0]]).convert("RGBA")
    image = add_bokeh(image, art, count=4)

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    image.putalpha(mask)

    draw = ImageDraw.Draw(image)
    draw.ellipse(
        (size * 0.09, size * 0.09, size * 0.91, size * 0.91),
        outline=(255, 255, 255, 70),
        width=8,
    )
    rtl_text(draw, (size / 2, size / 2 - 4), art["initial"], font(FONT_BLACK, 210), "#ffffff", anchor="mm")
    return image


def make_gallery(spec: dict, caption: str, index: int, size=(1200, 900)) -> Image.Image:
    width, height = size
    art = spec["art"]
    image = gradient(width, height, [art["colors"][1], art["colors"][0], art["colors"][2]])
    image = add_bokeh(image, art, count=7)

    draw = ImageDraw.Draw(image)
    if index == 1:
        for i in range(7):
            radius = 70 + i * 34
            cx = width * 0.28
            cy = height * 0.44
            draw.ellipse(
                (cx - radius, cy - radius, cx + radius, cy + radius),
                outline=(255, 255, 255, 26),
                width=2,
            )
    elif index == 2:
        for i in range(-4, 9):
            x = i * 130
            draw.line((x, height, x + height * 0.7, 0), fill=(255, 255, 255, 20), width=3)
    else:
        for row in range(5):
            for col in range(7):
                cx = width * 0.18 + col * 105
                cy = height * 0.2 + row * 95
                draw.ellipse((cx - 6, cy - 6, cx + 6, cy + 6), fill=(255, 255, 255, 34))

    draw.rounded_rectangle(
        (70, height - 210, width - 70, height - 70),
        radius=42,
        fill=(0, 0, 0, 78),
        outline=(255, 255, 255, 28),
        width=2,
    )
    rtl_text(draw, (width - 112, height - 148), caption, font(FONT_BOLD, 52), "#ffffff")
    rtl_text(
        draw,
        (width - 112, height - 192),
        f"تصویر {index} | {spec['name']}",
        font(FONT_MEDIUM, 28),
        "#ffffffb0",
    )
    return vignette(image, 90).convert("RGB")


def main() -> None:
    if len(sys.argv) != 2:
        print("usage: demo-images.py <output-dir>", file=sys.stderr)
        raise SystemExit(1)

    out = Path(sys.argv[1])
    businesses = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    for spec in businesses:
        folder = out / spec["slug"]
        folder.mkdir(parents=True, exist_ok=True)
        make_cover(spec).save(folder / "cover.png", optimize=True)
        make_logo(spec).save(folder / "logo.png", optimize=True)
        make_avatar(spec).save(folder / "avatar.png", optimize=True)
        for index, caption in enumerate(spec["art"]["captions"], start=1):
            make_gallery(spec, caption, index).save(folder / f"gallery-{index}.png", optimize=True)
        print(f"generated {folder}")

    print(f"done: {len(businesses)} businesses")


if __name__ == "__main__":
    main()
