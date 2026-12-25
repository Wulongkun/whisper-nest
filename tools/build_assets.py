#!/usr/bin/env python3
"""Build the hand-drawn PNG assets used by 耳语小窝.

The artwork is authored as inline SVG and rasterised with a local headless
Chrome/Edge. Run from the project root:  python tools/build_assets.py
"""
from __future__ import annotations

import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "miniprogram" / "assets"
BROWSER_CANDIDATES = [
    os.environ.get("CHROME_PATH", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
]

HEART = (
    "M0 9 C-4 6 -19 -2 -19 -12 C-19 -19 -11 -23 -6 -20 "
    "C-3 -18 -1 -15 0 -12 C1 -15 3 -18 6 -20 C11 -23 19 -19 19 -12 "
    "C19 -2 4 6 0 9 Z"
)
SPARK = "M0 -10 Q1.8 -1.8 10 0 Q1.8 1.8 0 10 Q-1.8 1.8 -10 0 Q-1.8 -1.8 0 -10 Z"


def find_browser() -> str:
    for candidate in BROWSER_CANDIDATES:
        if candidate and Path(candidate).exists():
            return candidate
    raise RuntimeError("No Chrome/Edge found. Set CHROME_PATH to your browser executable.")


def heart(cx, cy, size, fill, rotate=0, opacity=1, stroke=None, stroke_width=0):
    scale = size / 38.0
    stroke_attr = f' stroke="{stroke}" stroke-width="{stroke_width}" stroke-linejoin="round"' if stroke else ""
    fill_attr = "none" if fill is None else fill
    return (
        f'<path d="{HEART}" fill="{fill_attr}" opacity="{opacity}"{stroke_attr} '
        f'transform="translate({cx} {cy}) rotate({rotate}) scale({scale:.4f}) translate(0 7)"/>'
    )


def sparkle(cx, cy, size, fill, opacity=1, rotate=0):
    scale = size / 20.0
    return (
        f'<path d="{SPARK}" fill="{fill}" opacity="{opacity}" '
        f'transform="translate({cx} {cy}) rotate({rotate}) scale({scale:.4f})"/>'
    )


def dot(cx, cy, r, fill, opacity=1):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" opacity="{opacity}"/>'


def flower(cx, cy, r, petal="#FFFFFF", core="#FFD36E", petals=5, rotate=0):
    out = [f'<g transform="translate({cx} {cy}) rotate({rotate})">']
    for i in range(petals):
        ang = 360 / petals * i
        px = math.sin(math.radians(ang)) * r * 0.62
        py = -math.cos(math.radians(ang)) * r * 0.62
        out.append(f'<circle cx="{px:.2f}" cy="{py:.2f}" r="{r * 0.52:.2f}" fill="{petal}"/>')
    out.append(f'<circle cx="0" cy="0" r="{r * 0.38:.2f}" fill="{core}"/>')
    out.append("</g>")
    return "".join(out)


def leaf(cx, cy, length, angle, fill, opacity=1):
    return (
        f'<path d="M0 0 C{length * 0.35:.1f} {-length * 0.45:.1f} {length * 0.82:.1f} {-length * 0.35:.1f} '
        f'{length:.1f} 0 C{length * 0.78:.1f} {length * 0.32:.1f} {length * 0.32:.1f} {length * 0.4:.1f} 0 0 Z" '
        f'fill="{fill}" opacity="{opacity}" transform="translate({cx} {cy}) rotate({angle})"/>'
    )


def sparkles(points, color="#FFE3B2"):
    return "".join(sparkle(x, y, s, color, op) for x, y, s, op in points)


def eyes(cx1, cx2, cy, color="#5C403B", r=4.4, ry=5.4):
    return (
        f'<ellipse cx="{cx1}" cy="{cy}" rx="{r}" ry="{ry}" fill="{color}"/>'
        f'<ellipse cx="{cx2}" cy="{cy}" rx="{r}" ry="{ry}" fill="{color}"/>'
        f'<circle cx="{cx1 - 1.4}" cy="{cy - 1.8}" r="{r * 0.34:.1f}" fill="#FFFFFF"/>'
        f'<circle cx="{cx2 - 1.4}" cy="{cy - 1.8}" r="{r * 0.34:.1f}" fill="#FFFFFF"/>'
    )


# ---------------------------------------------------------------------------
# Avatars (128 x 128, rendered @2x -> 256)
# ---------------------------------------------------------------------------

def avatar_shell(bg: str, inner: str, bg_decor: str = "") -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><clipPath id="av-clip"><circle cx="64" cy="64" r="58"/></clipPath></defs>
<g clip-path="url(#av-clip)">
  <circle cx="64" cy="64" r="58" fill="{bg}"/>
  <circle cx="38" cy="24" r="40" fill="#FFFFFF" opacity=".24"/>
  <circle cx="110" cy="112" r="46" fill="#FFFFFF" opacity=".14"/>
  {bg_decor}
  {inner}
</g>
<circle cx="64" cy="64" r="57" fill="none" stroke="#FFFFFF" stroke-opacity=".72" stroke-width="2.5"/>
</svg>'''


def avatars():
    data = {}

    bear = f'''
<circle cx="31" cy="35" r="14.5" fill="#C68961"/>
<circle cx="31" cy="35" r="7" fill="#F3B8A1"/>
<circle cx="97" cy="35" r="14.5" fill="#C68961"/>
<circle cx="97" cy="35" r="7" fill="#F3B8A1"/>
<ellipse cx="64" cy="69" rx="38.5" ry="34.5" fill="#D59C76"/>
<ellipse cx="64" cy="80" rx="19" ry="14" fill="#FCE6D1"/>
{eyes(48, 80, 63)}
<ellipse cx="64" cy="74.5" rx="5.5" ry="4" fill="#533932"/>
<path d="M64 78.5 Q61 85 55 82.5 M64 78.5 Q67 85 73 82.5" fill="none" stroke="#533932" stroke-width="2.4" stroke-linecap="round"/>
<ellipse cx="37" cy="80" rx="8.5" ry="5" fill="#FF9C95" opacity=".62"/>
<ellipse cx="91" cy="80" rx="8.5" ry="5" fill="#FF9C95" opacity=".62"/>
<path d="M57 38 Q60 32 65 35 Q68 29 73 34" fill="none" stroke="#BF815B" stroke-width="3" stroke-linecap="round"/>
'''
    data["bear"] = avatar_shell("#FFE4D0", bear, sparkles([(20, 86, 8, .85), (108, 50, 7, .8)], "#FFFFFF"))

    bunny = f'''
<g transform="rotate(-9 47 40)"><ellipse cx="47" cy="31" rx="12" ry="27" fill="#FFFDFB" stroke="#EAD8D1" stroke-width="2"/><ellipse cx="47" cy="32" rx="5.5" ry="17" fill="#FFC2D0"/></g>
<g transform="rotate(9 81 40)"><ellipse cx="81" cy="31" rx="12" ry="27" fill="#FFFDFB" stroke="#EAD8D1" stroke-width="2"/><ellipse cx="81" cy="32" rx="5.5" ry="17" fill="#FFC2D0"/></g>
<ellipse cx="64" cy="73" rx="37" ry="33" fill="#FFFDFB" stroke="#EAD8D1" stroke-width="2"/>
{eyes(47, 81, 69, "#644752")}
<ellipse cx="64" cy="76" rx="3.6" ry="2.8" fill="#FF8FA6"/>
<path d="M64 79 Q60 85 55.5 82 M64 79 Q68 85 72.5 82" fill="none" stroke="#644752" stroke-width="2.4" stroke-linecap="round"/>
<ellipse cx="36" cy="80" rx="8.5" ry="5" fill="#FFA6B6" opacity=".72"/>
<ellipse cx="92" cy="80" rx="8.5" ry="5" fill="#FFA6B6" opacity=".72"/>
<path d="M94 58 Q86 49 82 56 Q85 64 94 58 Z" fill="#FF9FB5"/>
<path d="M94 58 Q102 49 106 56 Q103 64 94 58 Z" fill="#FF9FB5"/>
<circle cx="94" cy="58" r="4.2" fill="#FF82A0"/>
'''
    data["bunny"] = avatar_shell("#FFE1EA", bunny, sparkles([(23, 88, 8, .9), (106, 96, 6, .8)], "#FFFFFF"))

    cat = f'''
<path d="M27 58 L30 22 Q31 15 37 19 L60 38 Z" fill="#F3C36B"/>
<path d="M101 58 L98 22 Q97 15 91 19 L68 38 Z" fill="#F3C36B"/>
<path d="M33 49 L35 29 L49 40 Z" fill="#FFB5A1"/>
<path d="M95 49 L93 29 L79 40 Z" fill="#FFB5A1"/>
<ellipse cx="64" cy="72" rx="38" ry="31" fill="#F8CA79"/>
<path d="M55 44 L58 52 M64 42 L64 51 M73 44 L70 52" fill="none" stroke="#DFA450" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="64" cy="80" rx="17" ry="12" fill="#FFF7E5"/>
{eyes(48, 80, 65, "#5E4635")}
<path d="M61 74 Q64 71.5 67 74 Q65.5 78 64 78.5 Q62.5 78 61 74 Z" fill="#F28E8F"/>
<path d="M64 78.5 Q60 84 56 81 M64 78.5 Q68 84 72 81" fill="none" stroke="#5E4635" stroke-width="2.3" stroke-linecap="round"/>
<path d="M30 74 L39 76 M29 81 L38 81 M98 74 L89 76 M99 81 L90 81" fill="none" stroke="#B78655" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>
<ellipse cx="38" cy="80" rx="8" ry="4.8" fill="#FF9E93" opacity=".62"/>
<ellipse cx="90" cy="80" rx="8" ry="4.8" fill="#FF9E93" opacity=".62"/>
'''
    data["cat"] = avatar_shell("#FFF0C4", cat, sparkles([(20, 90, 8, .85), (108, 95, 6, .85)], "#FFFFFF"))

    chick = f'''
<path d="M60 34 Q53 18 63 24 Q64 12 72 25 Q80 18 74 35 Z" fill="#FFD05F"/>
<circle cx="64" cy="69" r="37" fill="#FFE079"/>
<ellipse cx="34" cy="90" rx="17" ry="12" fill="#FFD05F" opacity=".8"/>
{eyes(48, 80, 65, "#6A4A33")}
<path d="M56 74 Q64 69 72 74 Q64 80 56 74 Z" fill="#FFA55F"/>
<path d="M60 80 Q64 78 68 80 Q64 87 60 80 Z" fill="#F48D4F"/>
<ellipse cx="35" cy="79" rx="9" ry="5.5" fill="#FFA39C" opacity=".72"/>
<ellipse cx="93" cy="79" rx="9" ry="5.5" fill="#FFA39C" opacity=".72"/>
<ellipse cx="56" cy="46" rx="8" ry="4" fill="#FFF2B6" opacity=".55" transform="rotate(-24 56 46)"/>
'''
    data["chick"] = avatar_shell("#E2F4E8", chick, sparkles([(22, 88, 8, .9), (107, 98, 6, .85)], "#FFFFFF"))

    fox = f'''
<path d="M24 61 L29 21 Q30 14 37 19 L61 43 Z" fill="#EE916B"/>
<path d="M104 61 L99 21 Q98 14 91 19 L67 43 Z" fill="#EE916B"/>
<path d="M31 51 L33 30 L48 43 Z" fill="#7F554B" opacity=".86"/>
<path d="M97 51 L95 30 L80 43 Z" fill="#7F554B" opacity=".86"/>
<ellipse cx="64" cy="72" rx="37" ry="31" fill="#F39A70"/>
<path d="M28 77 Q40 68 64 80 Q88 68 100 77 Q92 103 64 103 Q36 103 28 77 Z" fill="#FFF7EC"/>
{eyes(48, 80, 65, "#5A3B34")}
<ellipse cx="64" cy="79" rx="5" ry="3.6" fill="#55362F"/>
<path d="M64 82.5 Q61 88 56 86 M64 82.5 Q67 88 72 86" fill="none" stroke="#55362F" stroke-width="2.3" stroke-linecap="round"/>
<ellipse cx="35" cy="80" rx="8.5" ry="4.8" fill="#FF9F9F" opacity=".7"/>
<ellipse cx="93" cy="80" rx="8.5" ry="4.8" fill="#FF9F9F" opacity=".7"/>
'''
    data["fox"] = avatar_shell("#FFE4DB", fox, sparkles([(20, 88, 8, .9), (108, 95, 6, .85)], "#FFFFFF"))

    frog = f'''
<circle cx="45" cy="42" r="16" fill="#9DD6A7"/>
<circle cx="83" cy="42" r="16" fill="#9DD6A7"/>
<circle cx="45" cy="42" r="10" fill="#FFFDF8"/>
<circle cx="83" cy="42" r="10" fill="#FFFDF8"/>
<circle cx="47" cy="43" r="4.6" fill="#3B624A"/>
<circle cx="81" cy="43" r="4.6" fill="#3B624A"/>
<circle cx="48.5" cy="41.5" r="1.5" fill="#FFFFFF"/>
<circle cx="82.5" cy="41.5" r="1.5" fill="#FFFFFF"/>
<ellipse cx="64" cy="72" rx="38" ry="31" fill="#9DD6A7"/>
<path d="M45 74 Q64 90 83 74" fill="none" stroke="#3B624A" stroke-width="3" stroke-linecap="round"/>
<circle cx="36" cy="76" r="2" fill="#6B9F78" opacity=".7"/>
<circle cx="92" cy="76" r="2" fill="#6B9F78" opacity=".7"/>
<ellipse cx="33" cy="80" rx="8.5" ry="5" fill="#FFAEAA" opacity=".72"/>
<ellipse cx="95" cy="80" rx="8.5" ry="5" fill="#FFAEAA" opacity=".72"/>
'''
    data["frog"] = avatar_shell("#DFF3E2", frog, sparkles([(20, 88, 8, .9), (108, 96, 6, .85)], "#FFFFFF"))

    return data


# ---------------------------------------------------------------------------
# Mood stickers (64 x 64, rendered @2x -> 128)
# ---------------------------------------------------------------------------

def mood_shell(bg: str, inner: str, ring="#FFFFFF") -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<circle cx="32" cy="32" r="29.5" fill="{bg}"/>
<circle cx="32" cy="32" r="28.5" fill="none" stroke="{ring}" stroke-opacity=".85" stroke-width="2"/>
{inner}
</svg>'''


def mini_face(cx, cy, color="#5E403C", gap=5.0, eye_r=1.7, smile=3.0):
    return (
        f'<circle cx="{cx - gap}" cy="{cy}" r="{eye_r}" fill="{color}"/>'
        f'<circle cx="{cx + gap}" cy="{cy}" r="{eye_r}" fill="{color}"/>'
        f'<path d="M{cx - smile} {cy + 2.2} Q{cx} {cy + 2.2 + smile} {cx + smile} {cy + 2.2}" '
        f'fill="none" stroke="{color}" stroke-width="1.6" stroke-linecap="round"/>'
    )


def moods():
    data = {}

    sweet = f'''
<path d="M32 20 C42 20 49 27 47 37 C45 46 36 53 32 56 C28 53 19 46 17 37 C15 27 22 20 32 20 Z" fill="#FF7E8A"/>
<path d="M27 21 Q22 14 18 17 Q22 21 24 23 Z" fill="#7FC69C"/>
<path d="M32 19 Q34 11 40 12 Q39 18 36 21 Z" fill="#8DD2A8"/>
<path d="M37 21 Q43 15 47 19 Q43 22 40 23 Z" fill="#71B98D"/>
<circle cx="25" cy="32" r="1.3" fill="#FFE8A6"/><circle cx="39" cy="32" r="1.3" fill="#FFE8A6"/>
<circle cx="27" cy="45" r="1.3" fill="#FFE8A6"/><circle cx="37" cy="45" r="1.3" fill="#FFE8A6"/>
<circle cx="32" cy="39" r="1.3" fill="#FFE8A6"/>
{mini_face(32, 36, "#663D42", 4.8, 1.5, 2.4)}
<ellipse cx="21" cy="24" rx="3" ry="5" fill="#FFFFFF" opacity=".35" transform="rotate(28 21 24)"/>
'''
    data["sweet"] = mood_shell("#FFE9EC", sweet)

    love = f'''
{heart(32, 32, 37, "#FF7285", rotate=-4)}
<path d="M20 24 Q23 18 29 16" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".62"/>
{mini_face(32, 33, "#FFFFFF", 5.0, 1.8, 2.8)}
<circle cx="24" cy="37" r="2.4" fill="#FFB1BC" opacity=".75"/>
<circle cx="40" cy="37" r="2.4" fill="#FFB1BC" opacity=".75"/>
{sparkle(49, 14, 8, "#FFD36E")}
{sparkle(14, 46, 6, "#FFFFFF")}
'''
    data["love"] = mood_shell("#FFE7E3", love)

    warm = f'''
<ellipse cx="32" cy="51" rx="20" ry="5" fill="#FFFFFF" opacity=".85"/>
<path d="M26 17 Q23 21 26 25" fill="none" stroke="#CFA077" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
<path d="M34 14 Q31 19 34 24" fill="none" stroke="#CFA077" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
<path d="M42 34 Q51 34 51 41 Q51 47 42 47" fill="none" stroke="#F1A05E" stroke-width="4" stroke-linecap="round"/>
<rect x="17" y="27" width="26" height="23" rx="8" fill="#F3A15F"/>
<ellipse cx="30" cy="30" rx="10" ry="3.2" fill="#FFD0A6" opacity=".65"/>
{heart(30, 39, 11, "#FFFDF8")}
{sparkle(49, 20, 7, "#FFD36E")}
'''
    data["warm"] = mood_shell("#FFF0D5", warm)

    miss = f'''
<ellipse cx="22" cy="38" rx="10" ry="8.5" fill="#FFFDFB"/>
<circle cx="31" cy="31" r="10" fill="#FFFDFB"/>
<ellipse cx="41" cy="37" rx="11" ry="9" fill="#FFFDFB"/>
<rect x="18" y="37" width="28" height="9" rx="4.5" fill="#FFFDFB"/>
{heart(32, 27, 13, "#FF8597", rotate=6)}
{mini_face(33, 39, "#63708F", 5, 1.5, 2.4)}
<circle cx="23" cy="42" r="2.2" fill="#FFB7C3" opacity=".8"/>
<circle cx="43" cy="42" r="2.2" fill="#FFB7C3" opacity=".8"/>
{sparkle(13, 24, 6, "#FFFFFF")}
{sparkle(50, 50, 5, "#FFFFFF")}
'''
    data["miss"] = mood_shell("#E7EEFF", miss)

    sunny = f'''
<g stroke="#FFB547" stroke-width="3.4" stroke-linecap="round">
  <path d="M32 7 V12"/><path d="M32 54 V57"/><path d="M8 33 H12"/><path d="M52 33 H56"/>
  <path d="M15 17 L18 20"/><path d="M46 46 L49 49"/><path d="M49 17 L46 20"/><path d="M18 46 L15 49"/>
</g>
<circle cx="32" cy="33" r="14" fill="#FFC857"/>
<ellipse cx="27" cy="27" rx="6" ry="3.5" fill="#FFE5A6" opacity=".65" transform="rotate(-25 27 27)"/>
{mini_face(32, 33, "#7B5633", 5.2, 1.7, 2.8)}
<circle cx="23" cy="37" r="2.3" fill="#FF9E7A" opacity=".65"/>
<circle cx="41" cy="37" r="2.3" fill="#FF9E7A" opacity=".65"/>
'''
    data["sunny"] = mood_shell("#FFF4C9", sunny)

    night = f'''
<circle cx="31" cy="32" r="18" fill="#FFE087"/>
<circle cx="40" cy="25" r="15" fill="#ECE6FF"/>
<path d="M21 32 Q24 35 27 32" fill="none" stroke="#7C6540" stroke-width="1.8" stroke-linecap="round"/>
<path d="M23 38 Q25 40 28 38" fill="none" stroke="#7C6540" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="22" cy="37" r="2.2" fill="#FFB0A0" opacity=".7"/>
{sparkle(45, 18, 9, "#FFFFFF")}
{sparkle(49, 39, 6, "#FFFFFF", 0.9)}
{sparkle(40, 49, 4.5, "#C8BCFF")}
'''
    data["night"] = mood_shell("#ECE6FF", night)

    cheer = f'''
<path d="M32 13 L37.8 24.8 L50.8 26.6 L41.3 35.7 L43.6 48.7 L32 42.5 L20.4 48.7 L22.7 35.7 L13.2 26.6 L26.2 24.8 Z"
      fill="#FFD369" stroke="#FFD369" stroke-width="5" stroke-linejoin="round"/>
{mini_face(32, 32, "#7A5934", 5.2, 1.7, 2.8)}
<circle cx="22" cy="36" r="2.3" fill="#FFA07A" opacity=".7"/>
<circle cx="42" cy="36" r="2.3" fill="#FFA07A" opacity=".7"/>
{sparkle(49, 14, 8, "#FFFFFF")}
{sparkle(13, 47, 6, "#FFFFFF")}
'''
    data["cheer"] = mood_shell("#E1F5EA", cheer)

    return data


# ---------------------------------------------------------------------------
# Icons (48 x 48, rendered @3x -> 144)
# ---------------------------------------------------------------------------

def icon_svg(inner, view=48):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{view}" height="{view}" viewBox="0 0 {view} {view}">{inner}</svg>'''


def icons():
    data = {}
    brown = "#A88F88"
    brown_dark = "#7C5F57"
    coral = "#FF7180"
    rose = "#F37C88"
    white = "#FFFFFF"

    # navigation icons
    def home_icon(color, filled):
        hfill = color if filled else color
        hop = 1 if filled else 0.22
        return icon_svg(
            f'<path d="M8 22.5 L22.6 9.7 Q24 8.5 25.4 9.7 L40 22.5" fill="none" stroke="{color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="M12.5 20.5 V36.5 Q12.5 40 16 40 H32 Q35.5 40 35.5 36.5 V20.5" fill="none" stroke="{color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
            + heart(24, 27.5, 13.5, hfill, opacity=hop)
        )
    data["nav-home"] = home_icon(brown, False)
    data["nav-home-active"] = home_icon(coral, True)

    def inbox_icon(color, filled):
        hop = 1 if filled else 0.22
        return icon_svg(
            f'<rect x="7" y="12" width="34" height="25" rx="7" fill="none" stroke="{color}" stroke-width="2.8"/>'
            f'<path d="M9.5 17 L24 28 L38.5 17" fill="none" stroke="{color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
            + heart(24, 33, 8.5, color, opacity=hop)
        )
    data["nav-inbox"] = inbox_icon(brown, False)
    data["nav-inbox-active"] = inbox_icon(coral, True)

    def us_icon(active):
        if active:
            return icon_svg(
                heart(30.5, 27, 22, "#FFA4AE") + heart(18, 23.5, 19, "#FF7180")
            )
        return icon_svg(
            heart(30.5, 27, 22, None, stroke=brown, stroke_width=2.6)
            + heart(18, 23.5, 19, None, stroke=brown, stroke_width=2.6)
        )
    data["nav-us"] = us_icon(False)
    data["nav-us-active"] = us_icon(True)

    data["nav-write"] = icon_svg(
        f'<path d="M10.5 37.5 L12.2 28.5 L30 10.7 Q31.4 9.3 32.8 10.7 L37.3 15.2 Q38.7 16.6 37.3 18 L19.5 35.8 Z" fill="{white}"/>'
        f'<path d="M27.4 13.3 L34.7 20.6" stroke="#FF7D8A" stroke-width="2.3" stroke-linecap="round"/>'
        f'<path d="M12.2 28.5 L19.5 35.8 L13 38.4 Q11.8 38.8 12.2 37.5 Z" fill="#FFE8EA"/>'
    )

    # back / close
    data["arrow-left"] = icon_svg(
        f'<path d="M35 24 H13 M21 12 L9 24 L21 36" fill="none" stroke="{brown_dark}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    data["close"] = icon_svg(
        f'<path d="M14 14 L34 34 M34 14 L14 34" fill="none" stroke="{brown_dark}" stroke-width="3.2" stroke-linecap="round"/>'
    )

    # copy
    def copy_icon(color):
        return icon_svg(
            f'<rect x="16" y="15" width="22" height="26" rx="6" fill="none" stroke="{color}" stroke-width="2.8"/>'
            f'<path d="M12 32 V11 Q12 8 15 8 H28" fill="none" stroke="{color}" stroke-width="2.8" stroke-linecap="round"/>'
            f'<path d="M22 25 H32 M22 31 H29" stroke="{color}" stroke-width="2.6" stroke-linecap="round"/>'
        )
    data["copy"] = copy_icon("#9A766B")

    def share_icon(color):
        return icon_svg(
            f'<path d="M20 18 L34 10 M20 30 L34 38 M14 20 A4.5 4.5 0 1 0 14 28 A4.5 4.5 0 1 0 14 20 Z M36 9 A4.5 4.5 0 1 0 36 17 A4.5 4.5 0 1 0 36 9 Z M36 31 A4.5 4.5 0 1 0 36 39 A4.5 4.5 0 1 0 36 31 Z" fill="{color}"/>'
        )
    data["share-white"] = share_icon(white)
    data["share"] = share_icon("#9A766B")

    # refresh
    data["refresh"] = icon_svg(
        f'<path d="M38 24 A14 14 0 1 1 33.3 13.2" fill="none" stroke="{rose}" stroke-width="3" stroke-linecap="round"/>'
        f'<path d="M33 7 L33.5 14.8 L25.8 14.8" fill="none" stroke="{rose}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    )

    # lock
    def lock_icon(color, width=2.9):
        return icon_svg(
            f'<path d="M16 21 V16 Q16 8.5 24 8.5 Q32 8.5 32 16 V21" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>'
            f'<rect x="10" y="21" width="28" height="19" rx="6.5" fill="none" stroke="{color}" stroke-width="{width}"/>'
            + heart(24, 30.5, 9.5, color)
        )
    data["lock"] = lock_icon("#A17C71")

    # hearts
    def heart_icon(fill, stroke=None):
        if stroke:
            return icon_svg(heart(24, 23.5, 34, None, stroke=stroke, stroke_width=3.0))
        return icon_svg(heart(24, 23.5, 34, fill))
    data["heart-line"] = heart_icon(None, stroke="#EE7180")
    data["heart-fill"] = heart_icon("#FF7B8A")
    data["heart-white"] = heart_icon(white)

    data["check-white"] = icon_svg(
        f'<path d="M10 25 L19.5 34.5 L38 13" fill="none" stroke="{white}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    data["edit"] = icon_svg(
        f'<path d="M12 35.5 L13.5 27.5 L29.5 11.5 Q30.8 10.2 32.1 11.5 L36.5 15.9 Q37.8 17.2 36.5 18.5 L20.5 34.5 Z" fill="none" stroke="#96746A" stroke-width="2.8" stroke-linejoin="round"/>'
        f'<path d="M26.5 14.5 L33.5 21.5 M12 35.5 L20.5 34.5" fill="none" stroke="#96746A" stroke-width="2.8" stroke-linecap="round"/>'
    )
    data["send-white"] = icon_svg(
        f'<path d="M41 8 L7 21.5 L20.5 27.5 L26.5 40.5 Z" fill="none" stroke="{white}" stroke-width="3" stroke-linejoin="round"/>'
        f'<path d="M20.5 27.5 L41 8" fill="none" stroke="{white}" stroke-width="3" stroke-linecap="round"/>'
    )

    # trust promises (56 canvas, rendered @2x -> 112)
    def promise_shell(inner, bg):
        return icon_svg(f'<circle cx="28" cy="28" r="28" fill="{bg}"/>{inner}', view=56)

    data["promise-secret"] = promise_shell(
        f'<rect x="14" y="19" width="28" height="21" rx="6" fill="none" stroke="#F07A84" stroke-width="2.6"/>'
        f'<path d="M15.5 23 L28 32 L40.5 23" fill="none" stroke="#F07A84" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
        + heart(28, 33.5, 9.5, "#FF8F99")
        + sparkle(45, 12, 7, "#FFD36E"),
        "#FFEDE3",
    )
    data["promise-lock"] = promise_shell(
        f'<path d="M21 25 V21 Q21 14 28 14 Q35 14 35 21 V25" fill="none" stroke="#F07A84" stroke-width="2.6" stroke-linecap="round"/>'
        f'<rect x="16" y="25" width="24" height="17" rx="6" fill="#FFFDF9" stroke="#F07A84" stroke-width="2.6"/>'
        + heart(28, 33.5, 9, "#FF8F99")
        + sparkle(45, 13, 6, "#FFD36E"),
        "#E9F4FF",
    )
    data["promise-reset"] = promise_shell(
        f'<path d="M41 28 A13 13 0 1 1 35.8 18.2" fill="none" stroke="#58B294" stroke-width="2.7" stroke-linecap="round"/>'
        f'<path d="M36 12.5 L36.4 19.5 L29.4 19.5" fill="none" stroke="#58B294" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>'
        + sparkle(28, 28, 15, "#FFD36E")
        + sparkle(40, 39, 6, "#FF9BA3"),
        "#E6F6EE",
    )

    data["notify-bell"] = promise_shell(
        f'<path d="M28 12 V16.5" fill="none" stroke="#F07A84" stroke-width="2.6" stroke-linecap="round"/>'
        f'<path d="M16 37 V28 Q16 18 28 18 Q40 18 40 28 V37 L44 41 H12 Z" fill="#FFFDF9" stroke="#F07A84" stroke-width="2.6" stroke-linejoin="round"/>'
        f'<path d="M24 44 Q28 48 32 44" fill="none" stroke="#F07A84" stroke-width="2.6" stroke-linecap="round"/>'
        + heart(28, 30.5, 12, "#FF8F99")
        + sparkle(45, 13, 7, "#FFD36E"),
        "#FFF1D8",
    )

    # app mark: squircle with heart
    def app_mark():
        return '''<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<defs>
  <linearGradient id="markG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9CA1"/><stop offset="1" stop-color="#F76E81"/></linearGradient>
</defs>
<rect x="3" y="3" width="58" height="58" rx="20" fill="url(#markG)"/>
<circle cx="22" cy="18" r="20" fill="#FFFFFF" opacity=".12"/>
''' + heart(32, 33, 34, "#FFFFFF", opacity=0.97) + sparkle(49, 14, 9, "#FFF0C8") + sparkle(15, 49, 6, "#FFE6EA") + '''
</svg>'''
    data["app-mark"] = app_mark()
    return data


# ---------------------------------------------------------------------------
# Illustrations
# ---------------------------------------------------------------------------

def illustrations():
    data = {}

    # --- hero envelope ------------------------------------------------------
    hero = '''<svg xmlns="http://www.w3.org/2000/svg" width="640" height="520" viewBox="0 0 640 520">
<defs>
  <linearGradient id="envFront" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFF9F1"/><stop offset="1" stop-color="#FFE6D4"/></linearGradient>
  <linearGradient id="envFlap" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#FFE3D0"/><stop offset="1" stop-color="#FFD0B8"/></linearGradient>
  <linearGradient id="letterG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF7F0"/></linearGradient>
</defs>
<ellipse cx="330" cy="320" rx="246" ry="172" fill="#FFDCCB" opacity=".62"/>
<circle cx="144" cy="182" r="44" fill="#FFEBDD" opacity=".85"/>
<circle cx="528" cy="368" r="58" fill="#FFEBDD" opacity=".7"/>

<!-- floating bits behind -->
''' + sparkles([(98, 138, 22, .95), (548, 112, 26, .9), (588, 254, 16, .8), (72, 360, 14, .8)], "#FFFFFF") + '''
<path d="M100 264 Q118 246 136 258" fill="none" stroke="#FFD2B9" stroke-width="5" stroke-linecap="round"/>
<path d="M520 198 Q538 180 556 192" fill="none" stroke="#FFD2B9" stroke-width="5" stroke-linecap="round"/>
''' + heart(100, 212, 34, "#FF9DA6", rotate=-18) + heart(540, 300, 28, "#FF8796", rotate=16) + heart(86, 310, 16, "#FFD36E", rotate=-12) + heart(572, 176, 18, "#FFB3BA", rotate=20) + '''

<g transform="rotate(-5 320 300)">
  <!-- open flap -->
  <path d="M156 264 Q300 68 320 62 Q340 68 484 264 Z" fill="url(#envFlap)" stroke="#F0BFA5" stroke-width="4" stroke-linejoin="round"/>
  <path d="M212 256 Q316 118 320 112 Q324 118 428 256" fill="none" stroke="#FFEDE1" stroke-width="5" stroke-linecap="round" opacity=".75"/>

  <!-- letter peeking out -->
  <g transform="rotate(5 320 206)">
    <rect x="232" y="92" width="176" height="236" rx="18" fill="#E7B49C" opacity=".26"/>
    <rect x="226" y="84" width="176" height="236" rx="18" fill="url(#letterG)" stroke="#F4D4C2" stroke-width="3"/>
    <rect x="270" y="84" width="86" height="22" rx="7" fill="#FFE4A8" opacity=".86"/>
    ''' + heart(314, 162, 62, "#FF8D99", rotate=-4) + '''
    <path d="M279 142 Q286 132 298 132" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".66"/>
    <path d="M266 224 H362 M266 248 H348 M266 272 H334" fill="none" stroke="#F1CDBE" stroke-width="9" stroke-linecap="round"/>
    ''' + sparkle(362, 126, 16, "#FFD36E") + heart(252, 130, 15, "#FFB3BA", rotate=-16) + '''
    <circle cx="382" cy="288" r="10" fill="#FFE5B8"/>
    <circle cx="382" cy="288" r="5" fill="#FFB3BA"/>
  </g>

  <!-- envelope front -->
  <rect x="148" y="248" width="344" height="198" rx="32" fill="#DDA58C" opacity=".25" transform="translate(0 12)"/>
  <rect x="148" y="246" width="344" height="198" rx="32" fill="url(#envFront)" stroke="#F0BFA5" stroke-width="4"/>
  <path d="M158 268 Q238 350 320 356 Q402 350 482 268" fill="#FFEBDD" opacity=".45"/>
  <path d="M156 262 L310 354 Q320 360 330 354 L484 262" fill="none" stroke="#EFC0A6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M167 430 L270 362 M473 430 L370 362" fill="none" stroke="#F5D2BD" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  <circle cx="320" cy="352" r="30" fill="#FF8B96"/>
  <circle cx="320" cy="352" r="23" fill="#FF7685"/>
  ''' + heart(320, 352, 27, "#FFF8F3") + '''
  <path d="M300 339 Q304 331 313 329" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".35"/>

  <!-- little paws holding the envelope -->
  <ellipse cx="176" cy="402" rx="24" ry="18" fill="#D9A17C" transform="rotate(-24 176 402)"/>
  <ellipse cx="464" cy="402" rx="24" ry="18" fill="#D9A17C" transform="rotate(24 464 402)"/>
  <path d="M169 404 Q173 410 180 410 M458 404 Q455 410 448 410" fill="none" stroke="#B77F5D" stroke-width="3" stroke-linecap="round" opacity=".7"/>
</g>

<!-- flowers and leaves -->
''' + leaf(146, 474, 44, -152, "#9DD4AF") + leaf(166, 484, 36, -118, "#B6DFC2") + leaf(494, 478, 46, -28, "#9DD4AF") + leaf(474, 488, 36, -62, "#B6DFC2") + flower(136, 458, 21, "#FFFDF8", "#FFD36E", rotate=8) + flower(510, 460, 19, "#FFFDF8", "#FFD36E", rotate=-10) + flower(492, 486, 13, "#FFE0E5", "#FFD36E") + sparkles([(410, 472, 12, .9), (218, 486, 10, .8)], "#FFFFFF") + '''
</svg>'''
    data["hero-envelope"] = hero

    # --- pair hero: bunny + bear sharing an envelope -----------------------
    pair = '''<svg xmlns="http://www.w3.org/2000/svg" width="680" height="460" viewBox="0 0 680 460">
<defs>
  <linearGradient id="pairBear" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#DFA981"/><stop offset="1" stop-color="#CD9069"/></linearGradient>
  <linearGradient id="pairBun" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFF1F4"/></linearGradient>
</defs>
<ellipse cx="340" cy="260" rx="264" ry="168" fill="#FFE2D1" opacity=".72"/>
<circle cx="122" cy="146" r="44" fill="#FFEEDF" opacity=".9"/>
<circle cx="566" cy="150" r="34" fill="#FFEEDF" opacity=".9"/>
<circle cx="548" cy="356" r="66" fill="#FFEEDF" opacity=".75"/>
<ellipse cx="340" cy="424" rx="222" ry="20" fill="#E9B9A3" opacity=".35"/>

<!-- floating hearts and sparkles -->
''' + heart(100, 102, 28, "#FF99A4", rotate=-16) + heart(586, 280, 30, "#FF8594", rotate=18) + heart(580, 86, 18, "#FFD36E", rotate=12) + heart(126, 274, 17, "#FFB6BD", rotate=-12) + heart(338, 60, 26, "#FF8E9A", rotate=-6) + sparkles([(156, 62, 17, .95), (520, 46, 20, .9), (610, 196, 14, .85), (70, 196, 12, .85)], "#FFFFFF") + '''

<!-- ground flowers -->
''' + leaf(112, 420, 40, -162, "#9DD4AF") + leaf(130, 430, 34, -112, "#B6DFC2") + leaf(575, 422, 38, -18, "#9DD4AF") + leaf(558, 432, 32, -68, "#B6DFC2") + flower(102, 410, 20, "#FFFDF8", "#FFD36E", rotate=10) + flower(580, 410, 18, "#FFFDF8", "#FFD36E", rotate=-8) + flower(148, 436, 13, "#FFE0E5", "#FFD36E") + flower(540, 438, 12, "#FFF1C8", "#FF9C9C") + '''

<!-- bunny (left) -->
<g>
  <g transform="rotate(-10 250 196)"><ellipse cx="250" cy="166" rx="26" ry="66" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="4"/><ellipse cx="250" cy="172" rx="11" ry="40" fill="#FFC5D2"/></g>
  <g transform="rotate(7 294 190)"><ellipse cx="294" cy="160" rx="25" ry="64" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="4"/><ellipse cx="294" cy="166" rx="10.5" ry="38" fill="#FFC5D2"/></g>
  <ellipse cx="262" cy="346" rx="66" ry="72" fill="url(#pairBun)" stroke="#E8D5CE" stroke-width="3.5"/>
  <ellipse cx="262" cy="358" rx="42" ry="47" fill="#FFEFF2"/>
  <ellipse cx="252" cy="232" rx="72" ry="64" fill="url(#pairBun)" stroke="#E8D5CE" stroke-width="3.5"/>
  <ellipse cx="211" cy="246" rx="15" ry="9" fill="#FFA7B7" opacity=".72"/>
  <ellipse cx="293" cy="246" rx="15" ry="9" fill="#FFA7B7" opacity=".72"/>
  <ellipse cx="226" cy="234" rx="7" ry="8" fill="#634651"/><circle cx="224" cy="231.5" r="2.3" fill="#FFFFFF"/>
  <ellipse cx="278" cy="234" rx="7" ry="8" fill="#634651"/><circle cx="276" cy="231.5" r="2.3" fill="#FFFFFF"/>
  <ellipse cx="252" cy="246" rx="6" ry="4.5" fill="#FF8FA6"/>
  <path d="M252 251 Q247 260 239 256 M252 251 Q257 260 265 256" fill="none" stroke="#634651" stroke-width="3.6" stroke-linecap="round"/>
  <!-- arm to envelope -->
  <ellipse cx="312" cy="324" rx="34" ry="22" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="3.5" transform="rotate(24 312 324)"/>
  <ellipse cx="218" cy="352" rx="22" ry="32" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="3.5" transform="rotate(24 218 352)"/>
  <!-- little feet -->
  <ellipse cx="246" cy="408" rx="27" ry="13" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="3"/>
  <ellipse cx="300" cy="410" rx="27" ry="13" fill="#FFFDFB" stroke="#E8D5CE" stroke-width="3"/>
</g>

<!-- bear (right) -->
<g>
  <circle cx="434" cy="170" r="28" fill="#D29770"/><circle cx="434" cy="170" r="13.5" fill="#F3B8A1"/>
  <circle cx="548" cy="170" r="28" fill="#D29770"/><circle cx="548" cy="170" r="13.5" fill="#F3B8A1"/>
  <ellipse cx="488" cy="350" rx="72" ry="74" fill="url(#pairBear)"/>
  <ellipse cx="488" cy="362" rx="46" ry="48" fill="#F9DEC9"/>
  <ellipse cx="490" cy="232" rx="76" ry="66" fill="url(#pairBear)"/>
  <ellipse cx="490" cy="252" rx="35" ry="27" fill="#FBE5D0"/>
  <ellipse cx="446" cy="246" rx="15" ry="9.5" fill="#FF9D95" opacity=".6"/>
  <ellipse cx="534" cy="246" rx="15" ry="9.5" fill="#FF9D95" opacity=".6"/>
  <ellipse cx="461" cy="226" rx="7" ry="8.5" fill="#523831"/><circle cx="459" cy="223.5" r="2.3" fill="#FFFFFF"/>
  <ellipse cx="519" cy="226" rx="7" ry="8.5" fill="#523831"/><circle cx="517" cy="223.5" r="2.3" fill="#FFFFFF"/>
  <ellipse cx="490" cy="240" rx="10" ry="7" fill="#523831"/>
  <path d="M490 247 Q484 257 474 252 M490 247 Q496 257 506 252" fill="none" stroke="#523831" stroke-width="3.6" stroke-linecap="round"/>
  <!-- arm to envelope -->
  <ellipse cx="432" cy="330" rx="38" ry="24" fill="#D79C75" transform="rotate(-24 432 330)"/>
  <ellipse cx="556" cy="358" rx="24" ry="35" fill="#D79C75" transform="rotate(-22 556 358)"/>
  <ellipse cx="537" cy="412" rx="29" ry="14" fill="#D79C75"/>
  <ellipse cx="481" cy="414" rx="29" ry="14" fill="#D79C75"/>
</g>

<!-- envelope between them -->
<g transform="rotate(-4 370 348)">
  <rect x="304" y="310" width="132" height="86" rx="15" fill="#D89E88" opacity=".3" transform="translate(0 6)"/>
  <rect x="302" y="304" width="136" height="90" rx="15" fill="#FFF9F0" stroke="#EFC3AA" stroke-width="3.5"/>
  <path d="M307 313 L370 351 L433 313" fill="none" stroke="#EFC3AA" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M307 388 L348 350 M433 388 L392 350" fill="none" stroke="#F4D5C2" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="370" cy="349" r="19" fill="#FF7F8D"/>
  ''' + heart(370, 349, 17, "#FFF9F2") + '''
  <!-- paws on top of envelope -->
  <ellipse cx="319" cy="321" rx="18" ry="13" fill="#FFFDFB" stroke="#E5D0C9" stroke-width="3" transform="rotate(-32 319 321)"/>
  <ellipse cx="432" cy="322" rx="19" ry="14" fill="#D79C75" transform="rotate(28 432 322)"/>
</g>
</svg>'''
    data["pair-hero"] = pair

    # --- mailbox ------------------------------------------------------------
    mailbox = '''<svg xmlns="http://www.w3.org/2000/svg" width="400" height="380" viewBox="0 0 400 380">
<defs>
  <linearGradient id="boxG" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFA5AC"/><stop offset="1" stop-color="#F87B8A"/></linearGradient>
</defs>
<ellipse cx="198" cy="212" rx="164" ry="142" fill="#FFE8DA" opacity=".85"/>
<ellipse cx="196" cy="336" rx="118" ry="17" fill="#E7B6A0" opacity=".4"/>

<!-- post -->
<rect x="182" y="274" width="30" height="68" rx="10" fill="#D9AB8E"/>
<rect x="188" y="280" width="8" height="54" rx="4" fill="#EBC5AC" opacity=".8"/>

<!-- flag -->
<path d="M286 176 V274" stroke="#E3B08F" stroke-width="9" stroke-linecap="round"/>
<path d="M286 186 Q308 178 326 192 L326 226 Q307 212 286 221 Z" fill="#FFD36E"/>
<circle cx="308" cy="204" r="4" fill="#FF9AA5"/>

<!-- body -->
<rect x="92" y="126" width="214" height="172" rx="64" fill="#D59382" opacity=".26" transform="translate(0 8)"/>
<rect x="92" y="122" width="214" height="172" rx="64" fill="url(#boxG)"/>
<rect x="112" y="142" width="174" height="132" rx="48" fill="#FFFFFF" opacity=".13"/>
<path d="M132 174 Q160 148 204 148" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity=".24"/>

<!-- slot and letter -->
<rect x="132" y="196" width="134" height="23" rx="11.5" fill="#C65163" opacity=".9"/>
<g transform="rotate(-6 196 178)">
  <rect x="156" y="130" width="86" height="66" rx="10" fill="#FFFDF9" stroke="#F0D4C8" stroke-width="2.5"/>
  <path d="M159 136 L199 164 L239 136" fill="none" stroke="#F0D4C8" stroke-width="3" stroke-linejoin="round"/>
  ''' + heart(199, 169, 22, "#FF8794") + '''
</g>
<rect x="132" y="196" width="134" height="23" rx="11.5" fill="#C65163" opacity=".94"/>

<!-- front emblem -->
<circle cx="199" cy="252" r="30" fill="#FFF6EC" opacity=".95"/>
''' + heart(199, 252, 30, "#FF7D8B") + '''
<circle cx="122" cy="158" r="7" fill="#FFD36E"/>
<circle cx="276" cy="266" r="6" fill="#FFF0C6" opacity=".9"/>

<!-- flowers and grass -->
''' + leaf(96, 340, 34, -158, "#9DD4AF") + leaf(110, 344, 28, -112, "#B6DFC2") + leaf(306, 340, 34, -22, "#9DD4AF") + leaf(292, 344, 28, -68, "#B6DFC2") + flower(86, 332, 17, "#FFFDF8", "#FFD36E", rotate=8) + flower(316, 330, 16, "#FFFDF8", "#FFD36E", rotate=-10) + sparkles([(60, 186, 14, .95), (340, 128, 15, .9), (352, 250, 10, .85)], "#FFFFFF") + heart(72, 242, 20, "#FF9BA5", rotate=-16) + heart(332, 84, 22, "#FF8794", rotate=14) + heart(76, 112, 12, "#FFD36E", rotate=-8) + '''
</svg>'''
    data["mailbox"] = mailbox

    # --- sealed envelope ----------------------------------------------------
    sealed = '''<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<defs>
  <linearGradient id="sealEnv" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFFBF4"/><stop offset="1" stop-color="#FFE7D6"/></linearGradient>
  <linearGradient id="sealFlap" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#FFE2CE"/><stop offset="1" stop-color="#FFD0B9"/></linearGradient>
</defs>
<ellipse cx="240" cy="206" rx="176" ry="126" fill="#FFE8DA" opacity=".92"/>
<ellipse cx="240" cy="302" rx="128" ry="16" fill="#DDA994" opacity=".35"/>
<circle cx="96" cy="130" r="28" fill="#FFEEDF" opacity=".9"/>
<circle cx="390" cy="110" r="22" fill="#FFEEDF" opacity=".9"/>

<g transform="rotate(-5 240 194)">
  <rect x="90" y="112" width="300" height="186" rx="30" fill="#D89F88" opacity=".25" transform="translate(0 10)"/>
  <rect x="90" y="106" width="300" height="186" rx="30" fill="url(#sealEnv)" stroke="#EFBEA6" stroke-width="4"/>
  <path d="M100 122 L230 206 Q240 212 250 206 L380 122 L380 138 Q240 240 100 138 Z" fill="url(#sealFlap)" opacity=".9"/>
  <path d="M98 118 L240 210 L382 118" fill="none" stroke="#EABB9F" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M108 280 L200 220 M372 280 L280 220" fill="none" stroke="#F4D0BA" stroke-width="3.4" stroke-linecap="round" opacity=".85"/>
  <circle cx="240" cy="215" r="34" fill="#FF8A96"/>
  <circle cx="240" cy="215" r="27" fill="#FF7183"/>
  ''' + heart(240, 215, 29, "#FFF8F2") + '''
  <path d="M222 203 Q226 195 234 192" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".42"/>
  <!-- postage stamp -->
  <g transform="rotate(7 350 150)">
    <rect x="332" y="134" width="38" height="44" rx="4" fill="#FFF7EC" stroke="#FFB6A2" stroke-width="2.6" stroke-dasharray="4 4"/>
    ''' + heart(351, 156, 18, "#FF8B98") + '''
  </g>
</g>

<!-- trinkets -->
''' + heart(58, 236, 26, "#FF98A3", rotate=-20) + heart(420, 248, 28, "#FF7F90", rotate=16) + heart(410, 68, 16, "#FFD36E", rotate=12) + heart(88, 78, 18, "#FFB5BD", rotate=-14) + sparkles([(64, 314, 15, .95), (434, 164, 15, .9), (434, 322, 12, .85), (46, 168, 10, .8)], "#FFFFFF") + leaf(410, 322, 34, -28, "#9DD4AF") + leaf(426, 326, 26, -66, "#B6DFC2") + flower(446, 314, 17, "#FFFDF8", "#FFD36E") + flower(60, 326, 15, "#FFFDF8", "#FFD36E") + leaf(70, 336, 30, -152, "#9DD4AF") + '''
</svg>'''
    data["sealed-envelope"] = sealed

    return data


# ---------------------------------------------------------------------------
# Share cover (500 x 400, opaque)
# ---------------------------------------------------------------------------

def share_cover():
    return '''<svg xmlns="http://www.w3.org/2000/svg" width="500" height="400" viewBox="0 0 500 400">
<defs>
  <linearGradient id="coverBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3E9"/><stop offset="0.55" stop-color="#FFE9DE"/><stop offset="1" stop-color="#FFE0E3"/></linearGradient>
  <linearGradient id="coverEnv" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFFCF5"/><stop offset="1" stop-color="#FFE4D2"/></linearGradient>
</defs>
<rect width="500" height="400" fill="url(#coverBg)"/>
<circle cx="76" cy="52" r="96" fill="#FFFFFF" opacity=".3"/>
<circle cx="458" cy="356" r="120" fill="#FFD9CE" opacity=".55"/>
<circle cx="430" cy="76" r="44" fill="#FFF7EC" opacity=".7"/>

<g transform="translate(312 198) rotate(7)">
  <ellipse cx="0" cy="10" rx="140" ry="122" fill="#FFD9C4" opacity=".55"/>
  <path d="M-92 22 Q0 -92 0 -96 Q0 -92 92 22 Z" fill="#FFD3BC"/>
  <rect x="-62" y="-82" width="122" height="154" rx="14" fill="#FFFFFF" stroke="#F2D4C3" stroke-width="2.5" transform="rotate(-4 0 0)"/>
  <path d="M-34 18 H34 M-34 38 H20" fill="none" stroke="#F1D2C4" stroke-width="6" stroke-linecap="round"/>
  <rect x="-100" y="6" width="200" height="118" rx="22" fill="url(#coverEnv)" stroke="#EEC1A9" stroke-width="3"/>
  <path d="M-94 16 L-8 78 L-2 82 L4 78 L90 16" fill="none" stroke="#EDBEA4" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="0" cy="76" r="20" fill="#FF7F8D"/>
  ''' + heart(0, 76, 18, "#FFF8F2") + '''
</g>

<g transform="translate(52 64)">
  <rect x="0" y="0" width="56" height="56" rx="19" fill="#FF7F8D"/>
  ''' + heart(28, 30, 32, "#FFFFFF") + sparkle(44, 12, 9, "#FFF0C8") + '''
</g>
<text x="54" y="162" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-size="39" font-weight="700" fill="#553E3A" letter-spacing="4">耳语小窝</text>
<text x="54" y="198" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-size="19" fill="#8E736D" letter-spacing="1.5">把悄悄话，只说给你听</text>
<g transform="translate(54 232)">
  <rect x="0" y="0" width="186" height="42" rx="21" fill="#FFFFFF" opacity=".84"/>
  ''' + heart(25, 22, 17, "#FF8492") + '''
  <text x="46" y="28" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-size="17" font-weight="600" fill="#F06E7D">只属于你们两个人</text>
</g>
<g fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".9">
  <path d="M36 292 l7 7 l11 -13"/><path d="M72 292 l7 7 l11 -13"/><path d="M108 292 l7 7 l11 -13"/>
</g>
''' + heart(404, 52, 26, "#FF8D99", rotate=16) + heart(60, 344, 22, "#FF9DA7", rotate=-14) + sparkle(258, 54, 20, "#FFD36E") + sparkle(136, 350, 13, "#FFFFFF") + sparkle(462, 330, 15, "#FFFFFF") + '''
</svg>'''


def main():
    browser = find_browser()
    print(f"Using browser: {browser}")
    tmp_dir = Path(tempfile.mkdtemp(prefix="whisper-assets-"))

    jobs = []
    for key, svg in avatars().items():
        jobs.append((f"avatars/avatar-{key}", 128, 128, svg, 2))
    for key, svg in moods().items():
        jobs.append((f"moods/mood-{key}", 64, 64, svg, 2))
    for key, svg in icons().items():
        view = 56 if (key.startswith("promise-") or key == "notify-bell") else (64 if key == "app-mark" else 48)
        jobs.append((f"icons/{key}", view, view, svg, 2 if view == 64 else (2 if view == 56 else 3)))
    for key, svg in illustrations().items():
        width, height = {"hero-envelope": (640, 520), "pair-hero": (680, 460), "mailbox": (400, 380), "sealed-envelope": (480, 360)}[key]
        jobs.append((f"illustrations/{key}", width, height, svg, 1))
    jobs.append(("illustrations/share-cover", 500, 400, share_cover(), 1))

    failures = []
    for idx, (rel, width, height, svg, scale) in enumerate(jobs):
        out_path = ASSETS / f"{rel}.png"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        html_path = tmp_dir / f"asset-{idx}.html"
        html = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
html, body {{ margin: 0; padding: 0; width: {width}px; height: {height}px; background: transparent; overflow: hidden; }}
svg {{ display: block; }}
</style></head><body>{svg}</body></html>"""
        html_path.write_text(html, encoding="utf-8")
        profile = tmp_dir / f"profile-{idx}"
        cmd = [
            browser,
            "--headless",
            "--disable-gpu",
            "--hide-scrollbars",
            "--no-sandbox",
            "--disable-extensions",
            f"--user-data-dir={profile}",
            f"--window-size={width},{height}",
            f"--force-device-scale-factor={scale}",
            "--default-background-color=00000000",
            f"--screenshot={out_path}",
            "file:///" + str(html_path).replace("\\", "/"),
        ]
        result = subprocess.run(cmd, capture_output=True, timeout=90)
        if not out_path.exists() or out_path.stat().st_size < 400:
            failures.append((rel, result.returncode))
            print(f"  FAIL {rel}")
        else:
            print(f"  ok   {rel}.png  ({out_path.stat().st_size // 1024} KB)")

    if failures:
        print("Failures:", failures)
        sys.exit(1)
    print(f"Built {len(jobs)} assets into {ASSETS}")


if __name__ == "__main__":
    main()
