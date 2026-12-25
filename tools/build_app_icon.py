#!/usr/bin/env python3
"""Generate the 耳语小窝 mini program avatar / app icon.

Outputs:
  design/app-icon/app-icon.png        (recommended, 1024 x 1024)
  design/app-icon/app-icon-512.png
  design/app-icon/app-icon-144.png
  design/app-icon/variants/{envelope,pair,heart}[ -512 | -144 ].png
  design/app-icon/preview.png         (side-by-side comparison)
  design/app-icon/source/*.svg

Run from the project root:  python tools/build_app_icon.py
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_assets import find_browser, heart, sparkle  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "design" / "app-icon"
VARIANTS = OUT / "variants"
SOURCE = OUT / "source"
RECOMMENDED = "envelope"


def svg_envelope() -> str:
    """Cream envelope with a coral heart seal, while bunny and bear peek over it."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFA5AA"/><stop offset=".52" stop-color="#FF7F8F"/><stop offset="1" stop-color="#F26179"/>
  </linearGradient>
  <radialGradient id="glow" cx="22%" cy="12%" r="78%">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity=".46"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="envG" x1="0" y1="0" x2=".8" y2="1">
    <stop offset="0" stop-color="#FFFCF6"/><stop offset="1" stop-color="#FFE6D3"/>
  </linearGradient>
  <linearGradient id="flapG" x1="0" y1="0" x2=".5" y2="1">
    <stop offset="0" stop-color="#FFE9D8"/><stop offset="1" stop-color="#FFD1BA"/>
  </linearGradient>
  <radialGradient id="sealG" cx="35%" cy="28%" r="82%">
    <stop offset="0" stop-color="#FF8A9A"/><stop offset="1" stop-color="#EF516B"/>
  </radialGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<rect width="1024" height="1024" fill="url(#glow)"/>
<circle cx="892" cy="884" r="248" fill="#FFD5C2" opacity=".30"/>
<circle cx="92" cy="864" r="176" fill="#FFD5C2" opacity=".22"/>

<!-- scattered sparkles -->
{sparkle(836, 170, 46, '#FFF3D2', 0.96)}
{sparkle(170, 166, 32, '#FFFFFF', 0.92)}
{sparkle(908, 402, 25, '#FFE9C4', 0.88)}
{sparkle(120, 402, 21, '#FFFFFF', 0.82)}
{heart(874, 282, 36, '#FFF1CB', rotate=18)}
{heart(144, 538, 28, '#FFE3DB', rotate=-16)}

<!-- bunny peeking from the left -->
<g transform="rotate(-12 310 230)">
  <ellipse cx="310" cy="230" rx="46" ry="128" fill="#FFFDFB" stroke="#F2D8CF" stroke-width="10"/>
  <ellipse cx="310" cy="242" rx="20" ry="84" fill="#FFC4D1"/>
</g>
<g transform="rotate(8 384 208)">
  <ellipse cx="384" cy="208" rx="44" ry="124" fill="#FFFDFB" stroke="#F2D8CF" stroke-width="10"/>
  <ellipse cx="384" cy="220" rx="19" ry="80" fill="#FFC4D1"/>
</g>
<ellipse cx="352" cy="398" rx="122" ry="108" fill="#FFFDFB" stroke="#F2D8CF" stroke-width="10"/>
<ellipse cx="316" cy="392" rx="13" ry="16" fill="#5E424B"/>
<ellipse cx="388" cy="392" rx="13" ry="16" fill="#5E424B"/>
<circle cx="311" cy="386" r="4.8" fill="#FFFFFF"/>
<circle cx="383" cy="386" r="4.8" fill="#FFFFFF"/>
<ellipse cx="352" cy="417" rx="10" ry="7.5" fill="#FF8FA6"/>
<path d="M352 425 Q345 438 333 432 M352 425 Q359 438 371 432" fill="none" stroke="#5E424B" stroke-width="7" stroke-linecap="round"/>
<ellipse cx="284" cy="432" rx="24" ry="14" fill="#FFA9B8" opacity=".76"/>
<ellipse cx="420" cy="432" rx="24" ry="14" fill="#FFA9B8" opacity=".76"/>
<path d="M414 300 Q372 262 356 300 Q374 330 414 300 Z" fill="#FF9FB5"/>
<path d="M414 300 Q456 262 472 300 Q454 330 414 300 Z" fill="#FF9FB5"/>
<circle cx="414" cy="300" r="16" fill="#FF7F9E"/>

<!-- bear peeking from the right -->
<circle cx="650" cy="252" r="56" fill="#D0936B"/><circle cx="650" cy="252" r="28" fill="#F5B69F"/>
<circle cx="782" cy="262" r="54" fill="#D0936B"/><circle cx="782" cy="262" r="27" fill="#F5B69F"/>
<ellipse cx="716" cy="406" rx="126" ry="110" fill="#D89D74"/>
<ellipse cx="716" cy="448" rx="54" ry="39" fill="#FCE4CF"/>
<ellipse cx="678" cy="394" rx="13" ry="16" fill="#553932"/>
<ellipse cx="754" cy="394" rx="13" ry="16" fill="#553932"/>
<circle cx="673" cy="388" r="4.8" fill="#FFFFFF"/>
<circle cx="749" cy="388" r="4.8" fill="#FFFFFF"/>
<ellipse cx="716" cy="430" rx="14" ry="10" fill="#4F332C"/>
<path d="M716 438 Q710 450 699 444 M716 438 Q722 450 733 444" fill="none" stroke="#4F332C" stroke-width="7" stroke-linecap="round"/>
<ellipse cx="626" cy="442" rx="23" ry="13" fill="#FF9C95" opacity=".62"/>
<ellipse cx="806" cy="442" rx="23" ry="13" fill="#FF9C95" opacity=".62"/>

<!-- envelope in front -->
<ellipse cx="512" cy="868" rx="326" ry="34" fill="#A53A51" opacity=".24"/>
<g transform="rotate(-3 512 642)">
  <rect x="166" y="480" width="692" height="410" rx="68" fill="#9E3349" opacity=".16"/>
  <rect x="166" y="466" width="692" height="410" rx="68" fill="url(#envG)" stroke="#FFF9F2" stroke-width="8"/>
  <path d="M178 492 L486 646 Q512 660 538 646 L846 492 L846 480 Q846 466 826 466 L190 466 Q178 466 178 480 Z" fill="url(#flapG)"/>
  <path d="M186 860 L432 706 M838 860 L592 706" fill="none" stroke="#F2CFBA" stroke-width="10" stroke-linecap="round" opacity=".9"/>
  <circle cx="512" cy="650" r="104" fill="url(#sealG)"/>
  <circle cx="512" cy="650" r="91" fill="none" stroke="#FFA6B2" stroke-width="5" opacity=".45"/>
  {heart(512, 650, 92, '#FFF8F2')}
  <path d="M468 612 Q481 593 505 587" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity=".36"/>
</g>
</svg>'''


def svg_pair() -> str:
    """Bunny and bear side by side with a coral heart floating between them."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFF3E7"/><stop offset=".5" stop-color="#FFE3D2"/><stop offset="1" stop-color="#FFD1C5"/>
  </linearGradient>
  <radialGradient id="soft" cx="50%" cy="42%" r="58%">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity=".62"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="heartG" x1="0" y1="0" x2=".8" y2="1">
    <stop offset="0" stop-color="#FF8E9B"/><stop offset="1" stop-color="#F15D76"/>
  </linearGradient>
  <linearGradient id="bearG" x1="0" y1="0" x2=".8" y2="1">
    <stop offset="0" stop-color="#DFA87F"/><stop offset="1" stop-color="#CE8F68"/>
  </linearGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<rect width="1024" height="1024" fill="url(#soft)"/>
<circle cx="512" cy="540" r="392" fill="#FFFFFF" opacity=".36"/>
<circle cx="118" cy="140" r="140" fill="#FFFFFF" opacity=".34"/>
<circle cx="914" cy="852" r="176" fill="#FFB7A8" opacity=".34"/>

<!-- ground shadow -->
<ellipse cx="512" cy="812" rx="356" ry="30" fill="#D59683" opacity=".22"/>

<!-- bunny -->
<g>
  <g transform="rotate(-10 288 222)">
    <ellipse cx="288" cy="222" rx="56" ry="152" fill="#FFFDFB" stroke="#E9D4CC" stroke-width="9"/>
    <ellipse cx="288" cy="236" rx="24" ry="100" fill="#FFC3D0"/>
  </g>
  <g transform="rotate(8 388 196)">
    <ellipse cx="388" cy="196" rx="54" ry="148" fill="#FFFDFB" stroke="#E9D4CC" stroke-width="9"/>
    <ellipse cx="388" cy="210" rx="23" ry="96" fill="#FFC3D0"/>
  </g>
  <ellipse cx="350" cy="502" rx="182" ry="160" fill="#FFFDFB" stroke="#E9D4CC" stroke-width="9"/>
  <ellipse cx="300" cy="490" rx="16" ry="20" fill="#5D414A"/>
  <ellipse cx="400" cy="490" rx="16" ry="20" fill="#5D414A"/>
  <circle cx="294" cy="483" r="5.6" fill="#FFFFFF"/>
  <circle cx="394" cy="483" r="5.6" fill="#FFFFFF"/>
  <ellipse cx="350" cy="522" rx="12" ry="9" fill="#FF8FA6"/>
  <path d="M350 532 Q342 547 327 540 M350 532 Q358 547 373 540" fill="none" stroke="#5D414A" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="256" cy="548" rx="28" ry="17" fill="#FFA6B7" opacity=".78"/>
  <ellipse cx="444" cy="548" rx="28" ry="17" fill="#FFA6B7" opacity=".78"/>
  <path d="M440 322 Q392 280 372 324 Q394 360 440 322 Z" fill="#FF9FB5"/>
  <path d="M440 322 Q488 280 508 324 Q486 360 440 322 Z" fill="#FF9FB5"/>
  <circle cx="440" cy="322" r="18" fill="#FF7F9E"/>
</g>

<!-- bear -->
<g>
  <circle cx="648" cy="266" r="72" fill="#D0936B"/><circle cx="648" cy="266" r="36" fill="#F5B69F"/>
  <circle cx="818" cy="278" r="68" fill="#D0936B"/><circle cx="818" cy="278" r="34" fill="#F5B69F"/>
  <ellipse cx="730" cy="512" rx="192" ry="166" fill="url(#bearG)"/>
  <ellipse cx="730" cy="562" rx="82" ry="56" fill="#FBE2CC"/>
  <ellipse cx="680" cy="496" rx="16" ry="20" fill="#51352E"/>
  <ellipse cx="780" cy="496" rx="16" ry="20" fill="#51352E"/>
  <circle cx="674" cy="489" r="5.6" fill="#FFFFFF"/>
  <circle cx="774" cy="489" r="5.6" fill="#FFFFFF"/>
  <ellipse cx="730" cy="538" rx="18" ry="12" fill="#4D322B"/>
  <path d="M730 548 Q722 564 706 556 M730 548 Q738 564 754 556" fill="none" stroke="#4D322B" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="614" cy="556" rx="29" ry="18" fill="#FF9E94" opacity=".66"/>
  <ellipse cx="846" cy="556" rx="29" ry="18" fill="#FF9E94" opacity=".66"/>
</g>

<!-- heart & sparkles -->
<ellipse cx="512" cy="334" rx="106" ry="34" fill="#D47C78" opacity=".16" transform="rotate(-4 512 334)"/>
{heart(512, 308, 182, '#F05C75', rotate=-4, opacity=0.22)}
{heart(512, 294, 182, 'url(#heartG)', rotate=-4)}
<path d="M452 252 Q466 228 498 220" fill="none" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round" opacity=".52"/>
{sparkle(250, 118, 42, '#FFFFFF', 0.95)}
{sparkle(798, 112, 34, '#FFD36E', 0.95)}
{sparkle(902, 448, 28, '#FFFFFF', 0.9)}
{sparkle(118, 520, 24, '#FFFFFF', 0.86)}
{heart(128, 352, 36, '#FF98A5', rotate=-18)}
{heart(884, 226, 32, '#FF98A5', rotate=18)}
</svg>'''


def svg_heart() -> str:
    """A big cream heart with bunny and bear ears peeking from behind."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFA0A6"/><stop offset=".55" stop-color="#FF7C8C"/><stop offset="1" stop-color="#F15F78"/>
  </linearGradient>
  <radialGradient id="glow" cx="22%" cy="12%" r="78%">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity=".44"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="heartG" x1="0" y1="0" x2=".7" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFEADB"/>
  </linearGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<rect width="1024" height="1024" fill="url(#glow)"/>
<circle cx="902" cy="880" r="236" fill="#FFD5C2" opacity=".28"/>
<circle cx="96" cy="884" r="170" fill="#FFD5C2" opacity=".2"/>

<!-- bunny ears peeking on the left -->
<g transform="rotate(-14 330 244)">
  <ellipse cx="330" cy="244" rx="52" ry="142" fill="#FFFDFB" stroke="#F1D7CE" stroke-width="10"/>
  <ellipse cx="330" cy="258" rx="22" ry="94" fill="#FFC4D1"/>
</g>
<g transform="rotate(9 420 212)">
  <ellipse cx="420" cy="212" rx="50" ry="138" fill="#FFFDFB" stroke="#F1D7CE" stroke-width="10"/>
  <ellipse cx="420" cy="226" rx="21" ry="90" fill="#FFC4D1"/>
</g>
<!-- bear ears peeking on the right -->
<circle cx="632" cy="282" r="68" fill="#D0936B"/><circle cx="632" cy="282" r="34" fill="#F5B69F"/>
<circle cx="790" cy="262" r="64" fill="#D0936B"/><circle cx="790" cy="262" r="32" fill="#F5B69F"/>

<!-- big heart -->
{heart(512, 590, 520, '#B43D56', rotate=-3, opacity=0.2)}
{heart(512, 564, 520, 'url(#heartG)', rotate=-3)}
<path d="M318 486 Q340 424 404 402" fill="none" stroke="#FFFFFF" stroke-width="18" stroke-linecap="round" opacity=".72"/>
<path d="M330 636 Q362 700 430 728" fill="none" stroke="#FFD9C6" stroke-width="12" stroke-linecap="round" opacity=".55"/>
{heart(512, 566, 150, '#FF7B8B', rotate=-3, opacity=0.95)}
<path d="M462 528 Q470 512 490 506" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity=".5"/>

<!-- sparkles -->
{sparkle(828, 160, 44, '#FFF3D2', 0.96)}
{sparkle(166, 152, 32, '#FFFFFF', 0.92)}
{sparkle(902, 440, 24, '#FFE9C4', 0.9)}
{sparkle(122, 470, 22, '#FFFFFF', 0.84)}
{sparkle(850, 820, 20, '#FFFFFF', 0.8)}
</svg>'''


VARIANTS_DATA = [
    ("envelope", svg_envelope, "信封"),
    ("pair", svg_pair, "双人小窝"),
    ("heart", svg_heart, "奶糖爱心"),
]


def render_svg(browser: str, name: str, svg: str, tmp_dir: Path) -> Image.Image:
    html_path = tmp_dir / f"{name}.html"
    html_path.write_text(
        "<!doctype html><html><head><meta charset='utf-8'><style>"
        "html,body{margin:0;padding:0;width:1024px;height:1024px;background:transparent;overflow:hidden}"
        "svg{display:block}</style></head><body>" + svg + "</body></html>",
        encoding="utf-8",
    )
    png_path = tmp_dir / f"{name}-raw.png"
    profile = tmp_dir / f"profile-{name}"
    cmd = [
        browser, "--headless", "--disable-gpu", "--hide-scrollbars", "--no-sandbox",
        "--disable-extensions", f"--user-data-dir={profile}", "--window-size=1024,1024",
        "--force-device-scale-factor=1", "--default-background-color=00000000",
        f"--screenshot={png_path}", "file:///" + str(html_path).replace("\\", "/"),
    ]
    subprocess.run(cmd, capture_output=True, timeout=90)
    if not png_path.exists():
        raise RuntimeError(f"failed to render {name}")
    return Image.open(png_path).convert("RGB")


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def circle_mask(size: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    return mask


def load_font(size: int, bold: bool = True):
    candidates = [
        r"C:\Windows\Fonts\msyhbd.ttc" if bold else r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\msyh.ttc",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_preview(icons: dict[str, Image.Image], tmp_dir: Path) -> None:
    width, height = 1480, 780
    sheet = Image.new("RGB", (width, height), "#FFF8F1")
    draw = ImageDraw.Draw(sheet)
    title_font = load_font(38, True)
    label_font = load_font(30, True)
    sub_font = load_font(21, False)

    draw.text((56, 34), "耳语小窝 · 小程序头像候选", font=title_font, fill="#4D3833")
    draw.text((58, 88), "建议上传 1024×1024 PNG；微信会自动裁成圆形/圆角方形显示", font=sub_font, fill="#8B716B")

    big = 360
    col_w = 450
    start_x = 60
    top = 154
    for idx, (key, _fn, label) in enumerate(VARIANTS_DATA):
        icon = icons[key]
        x = start_x + idx * col_w
        # big rounded-square presentation
        big_icon = icon.resize((big, big), Image.LANCZOS)
        sheet.paste(big_icon, (x, top), rounded_mask(big, 86))
        # small rounded-square + circle presentations
        small = icon.resize((104, 104), Image.LANCZOS)
        sheet.paste(small, (x + 10, top + big + 36), rounded_mask(104, 26))
        circ = icon.resize((112, 112), Image.LANCZOS)
        sheet.paste(circ, (x + 142, top + big + 32), circle_mask(112))
        draw.text((x + 272, top + big + 62), "144 / 圆形", font=sub_font, fill="#8B716B")
        # label
        title = label + (" · 推荐" if key == RECOMMENDED else "")
        draw.text((x + 10, top + big + 158), title, font=label_font, fill="#4D3833" if key == RECOMMENDED else "#7A5D55")
    sheet.save(OUT / "preview.png")


def main() -> None:
    browser = find_browser()
    OUT.mkdir(parents=True, exist_ok=True)
    VARIANTS.mkdir(parents=True, exist_ok=True)
    SOURCE.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp(prefix="whisper-icon-"))

    icons: dict[str, Image.Image] = {}
    for key, fn, _label in VARIANTS_DATA:
        svg = fn()
        (SOURCE / f"{key}.svg").write_text(svg, encoding="utf-8")
        image = render_svg(browser, key, svg, tmp_dir)
        icons[key] = image
        image.save(VARIANTS / f"{key}.png", "PNG", optimize=True)
        image.resize((512, 512), Image.LANCZOS).save(VARIANTS / f"{key}-512.png", "PNG", optimize=True)
        image.resize((144, 144), Image.LANCZOS).save(VARIANTS / f"{key}-144.png", "PNG", optimize=True)
        print(f"rendered variant {key}: {image.size}")

    recommended = icons[RECOMMENDED]
    recommended.save(OUT / "app-icon.png", "PNG", optimize=True)
    recommended.resize((512, 512), Image.LANCZOS).save(OUT / "app-icon-512.png", "PNG", optimize=True)
    recommended.resize((144, 144), Image.LANCZOS).save(OUT / "app-icon-144.png", "PNG", optimize=True)
    build_preview(icons, tmp_dir)
    print(f"recommended -> {OUT / 'app-icon.png'}")
    shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
