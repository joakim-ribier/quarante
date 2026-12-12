---
paths:
  - "brand/**"
  - "ui/index.html"
  - "ui/public/**"
  - "deploy/*.nginx"
---

# Icons, sharing and search engines

**`brand/`**: the source of every icon — master `icon.svg`, `favicon.svg`, PNGs (16, 32, 192, 512, maskable), `favicon.ico`, `apple-touch-icon.png`, `og-image.png`, `site.webmanifest`, a `README.md` (the idea of the drawing and its colors, a table of the files with their use and size, where they are copied, how to redo them), and a `render.sh` that regenerates the PNGs and copies the served files into `ui/public/`. An icon is changed in `brand/`, never in `ui/public/`.

**Share image**: the preview of a link sent in a message. `ui/index.html` declares `og:title`, `og:description`, `og:image` (1200 × 630) and `twitter:card`, the image with its full address, `__ORIGIN__/og-image.png`: nginx writes the site's there (`deploy/<app>.nginx`), never hard-coded.

**Search engines**: `ui/public/robots.txt`, from the first deployment on.
- Private site (opened by a link or an invitation): `<meta name="robots" content="noindex, nofollow" />` in `ui/index.html`, and a `robots.txt` that disallows `/api/` only. No `Disallow: /`: a robot that does not read the page does not see the `noindex`, and some messaging apps no longer show the link's preview.
- Public site: `robots.txt` allows everything but the private pages and `/api/`, and gives the address of `sitemap.xml`.
