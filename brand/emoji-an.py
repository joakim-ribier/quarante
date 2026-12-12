#!/usr/bin/env python3
"""Draws the app's own emoji, the "AN" of the title's "quarANte", stamped in red
in its frame, and writes it as a font of one character, U+E040 (of Unicode's
private use).

    python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools brotli
    /tmp/fonts/bin/python brand/emoji-an.py      (after make ui-install)

The letters are Special Elite's (Apache License 2.0), from the page's own copy.
"""

from math import radians
from pathlib import Path

from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Identity
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SPECIAL_ELITE = ROOT / "ui/node_modules/@fontsource/special-elite/files/special-elite-latin-400-normal.woff2"
OUTPUT = ROOT / "ui/src/styles/emoji-an.woff2"

CODE = 0xE040
RED = (0xC4 / 255, 0x40 / 255, 0x2F / 255, 1.0)  # --accent

EM = 1000
ADVANCE = 1300
# The stamp's middle, on an emoji's; leaning as the title's does.
MIDDLE = (ADVANCE / 2, 350)
TURN = 6  # degrees

# The title's stamp (.app-word .an in AppName.css), in em of its letters.
SIZE = 740  # its em, in this font's units
LINE_HEIGHT = 1.1
PADDING_SIDE, PADDING_BOTTOM = 0.1, 0.02
LETTER_SPACING = 0.02
# A little over the title's 0.05: in a text this small, the page would keep it at 1.5px.
BORDER = 0.065


def rectangle(pen, left, bottom, right, top, is_hole=False):
    corners = [(left, bottom), (left, top), (right, top), (right, bottom)]
    if is_hole:
        corners.reverse()
    pen.moveTo(corners[0])
    for corner in corners[1:]:
        pen.lineTo(corner)
    pen.closePath()


def draw():
    font = TTFont(SPECIAL_ELITE)
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    units = font["head"].unitsPerEm
    letters = [glyphs[names[ord(letter)]] for letter in "AN"]

    # Laid out as the browser does, from the padding's bottom left corner.
    ascent, descent = font["hhea"].ascent / units, -font["hhea"].descent / units
    width = 2 * PADDING_SIDE + sum(g.width / units + LETTER_SPACING for g in letters)
    height = LINE_HEIGHT + PADDING_BOTTOM
    baseline = PADDING_BOTTOM + (LINE_HEIGHT - ascent - descent) / 2 + descent

    out = TTGlyphPen(None)
    stamp = Identity.translate(*MIDDLE).rotate(radians(TURN)).scale(SIZE).translate(-width / 2, -height / 2)
    frame = TransformPen(out, stamp)
    rectangle(frame, -BORDER, -BORDER, width + BORDER, height + BORDER)
    rectangle(frame, 0, 0, width, height, is_hole=True)

    x = PADDING_SIDE
    for glyph in letters:
        glyph.draw(TransformPen(Cu2QuPen(out, 1.0), stamp.translate(x, baseline).scale(1 / units)))
        x += glyph.width / units + LETTER_SPACING
    return out.glyph()


def main():
    glyph = draw()
    empty = TTGlyphPen(None).glyph()
    names = [".notdef", "an", "an.red"]
    builder = FontBuilder(EM, isTTF=True)
    builder.setupGlyphOrder(names)
    builder.setupCharacterMap({CODE: "an"})
    # Without colours, the same drawing in the text's own.
    builder.setupGlyf({".notdef": empty, "an": glyph, "an.red": glyph})
    builder.setupHorizontalMetrics({n: (ADVANCE, 0) for n in names})
    builder.setupHorizontalHeader(ascent=900, descent=-200)
    builder.setupNameTable({"familyName": "Quarante Emoji", "styleName": "Regular"})
    builder.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200)
    builder.setupPost()
    builder.font["COLR"] = buildCOLR({"an": [("an.red", 0)]}, version=0)
    builder.font["CPAL"] = buildCPAL([[RED]])
    builder.font.flavor = "woff2"
    builder.font.save(OUTPUT)
    print(f"{OUTPUT.relative_to(ROOT)}: {OUTPUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
