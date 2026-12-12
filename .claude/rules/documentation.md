---
paths:
  - "README.md"
  - "readme/**"
  - "docs/**"
---

# Documentation

**Site**: GitHub Pages, Jekyll with the `just-the-docs` theme (`remote_theme`), in `docs/`.
- `make docs` serves the site locally, reloaded on every change.
- Plugins: `jekyll-remote-theme`, `jekyll-sitemap`. Search enabled.
- FR at the root of `docs/`, EN mirror in `docs/en/` with the same file name, `lang: en`, `permalink: /en/…` and `nav_exclude: true`. An FR/EN switch in `docs/_includes/header_custom.html` leads to the mirror page.
- Any page added or changed is so in both languages, in the same commit.

**Theme**: the app's own. A `docs/_sass/color_schemes/<app>.scss` scheme (light or dark depending on the app) takes its colors from `brand/`, adjustments in `docs/_sass/custom/custom.scss`. The site's favicons are copied from `brand/`.

**Screenshots** (in `docs/assets/images/`, the README's in `readme/`):
- Terminal: `freeze --execute "<command>" --window --border.radius 8 --shadow.blur 20 --shadow.y 10 --margin 20 --padding 20,40 --output <file>.png`.
- App: same presentation — equal margin on each side, rounded corners, same shadow, plain background.
- All: then `sips -Z 2400 <file>.png`, for the same maximum width.

**README**: in English, short, for someone who discovers the project. In this order:
1. The icon (`brand/icon.svg`), centered, `width="128"`, with an `alt` that describes it, then `# <app>`.
2. What the project is and for whom, in 2 or 3 sentences; a screenshot of the main screen (`readme/`), made-up data; what can be done with it, in 3 to 5 points; the stack in one sentence.
3. `## Prerequisites`: the tools to install and their version.
4. `## Makefile`: `make` lists everything; only the commands to start are written.
5. `## Testing`: `make test`, `make lint`, what to run before a commit.
6. `## Releases`: where to find them, or that there are none yet.
7. `## Deployment`: what the server must have, the first time (your machine, then the server), `.env`'s settings in a table (setting, where, what), the next times, what runs, the backups.
8. `## License`: the license, and the one of other people's data, fonts and images.

**Badges** of the README, on a line of their own, right under `# <app>`. Only those that work for this project:
- Checks, if `.github/workflows/checks.yml` exists: `[![Checks](https://github.com/<account>/<app>/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/<account>/<app>/actions/workflows/checks.yml)`;
- Latest, if `latest.yml` exists: the same with `latest.yml`, its link going to `https://github.com/<account>/<app>/releases/tag/latest`;
- Version, if the repository is public and a `vX.Y.Z` is published: `[![Version](https://img.shields.io/github/v/release/<account>/<app>?label=version)](https://github.com/<account>/<app>/releases/latest)`.

`shields.io` does not see a private repository. No badge whose value is written by hand and changes (Go's version, coverage): it ends up wrong.

- A section the project has no use for is removed, not left empty.
- Never a real server name, domain, email address or secret: `<app>.example.org`.
- A command comes with a comment that says what it does, and it has been tried.
