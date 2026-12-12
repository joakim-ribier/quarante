# quarante's icon pack

The calendar's title, made small: its handwritten "40" over the yellow hatching, the red underline
and the stamped "AN", on the calendar's dotted paper. The digits and the letters are the outlines of
the title's own fonts (Caveat Bold, Special Elite): an SVG shown as an image loads no font.

This folder is the source of every icon: the page uses copies (`ui/public/`). To change an icon,
change it here, then run `./brand/render.sh`: it renders the PNGs and the `.ico` again and copies
the served files into `ui/public/`.

## Files

| File | Use |
|---|---|
| `icon.svg` | Master SVG (512): dotted paper, hatching and stamp |
| `favicon.svg` | SVG favicon for 16–48 px: no dots, hatching nor stamp, a plain yellow band, a larger and thicker 40 |
| `favicon.ico` | 16 + 32 + 48 px, for `/favicon.ico` and old browsers |
| `favicon-16.png`, `favicon-32.png` | PNG favicons |
| `apple-touch-icon.png` | 180 px, full-bleed (iOS rounds the corners itself), made from the maskable version |
| `icon-192.png`, `icon-512.png` | Home screen icons (Android, PWA) |
| `icon-maskable.svg`, `icon-maskable-512.png` | Android's maskable version: the drawing fits in the safe zone (80%) |
| `og-image.html`, `og-image.png` | Preview image of a link sent in a message (1200 × 630), rendered from the HTML page; nothing of the gifts. Also at the top of the project's README |
| `site.webmanifest` | The page's manifest |
| `emoji-an.py` | The app's own emoji, the title's red framed "AN": writes the font `ui/src/styles/emoji-an.woff2` (its first lines say how to run it) |
| `render.sh`, `ico.py` | Render the PNGs and assemble the `.ico` |

## Palette

- Paper: `#f7f2e6` → `#ebe2cd`, dots `#8a7d63` at 28% (the page's background: `#efe8d8`; the favicon's plain paper: `#f3ecdc`)
- Ink: `#1f2233`
- The title's red: `#c4402f`
- Yellow hatching: `#f2cd5c`
- The stamp's paper: `#fbf6ea`
- Rounded corners: tile `rx 112/512`

## Where each file is used

All of them are copied into `ui/public/`.

| Files | Declared in |
|---|---|
| `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `site.webmanifest`, `og-image.png` | `ui/index.html` |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | `site.webmanifest` |

`icon.svg`, `icon-maskable.svg`, `favicon-16.png` and `favicon-32.png` are not copied anywhere:
they are the sources, and variants at hand.

A link's preview needs its image's full address: `ui/index.html` says `__ORIGIN__/og-image.png`,
and nginx writes the site's there (`sub_filter`, `deploy/quarante.nginx`).

## Rendering the PNGs again

```bash
./brand/render.sh
```

No ImageMagick or SVG converter needed: headless Chrome renders each SVG at 512 px
(`--headless=new --default-background-color=00000000 --screenshot`), `sips` (macOS) scales it down
to the other sizes, and `ico.py` packs the 16, 32 and 48 px PNGs into `favicon.ico` (the format
accepts PNGs). `og-image.html` takes the page's fonts from `ui/node_modules/@fontsource/`: run
`make ui-install` first.
