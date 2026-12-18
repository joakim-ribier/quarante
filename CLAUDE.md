# CLAUDE.md -- quarante

The shared rules of my projects, copied when the project is created by `bootstrap.sh` (from the install repository). This file is read whole in every session: it keeps only what is always useful. What is specific to this project (what it does, its architecture, its commands) goes in the "This project" section at the bottom, and wins over the shared rules when they conflict.

## Safety

- **Git**: commit and push only when asked, directly on `main`.
- **Server**: reading is free (ssh, status, logs, copying a backup to test locally). Any write (deploy, install, restart, files, data) only after approval.

## Rules by subject

Each subject's details are in `.claude/rules/`, loaded on their own when a file they cover is read or changed (`paths`, at the top of each file). To prepare a plan or answer about one of these subjects without opening such a file, read the rule first.

| File | Before touching |
|---|---|
| `.claude/rules/ui.md` | a screen, a component, a style, a button |
| `.claude/rules/page.md` | the icons (`brand/`), the share image, `robots.txt` |
| `.claude/rules/api.md` | a route, a response, an error code |
| `.claude/rules/translation.md` | a visible text, an error's sentence, a log |
| `.claude/rules/documentation.md` | the README, the documentation site, a screenshot |
| `.claude/rules/security.md` | a route, an input, a session, a rate limit, an uploaded file, nginx |
| `.claude/rules/deployment.md` | the Makefile, `.env`, `deploy/`, lint, CI, Docker |
| `.claude/rules/skills.md` | the skills to install |

## Default stack

**Versions**: always the latest stable version, patch included, for everything that enters the project: language, dependency, tool, GitHub action, Docker image (Node: the latest LTS). Check it at the source (`go list -m <module>@latest`, `npm view <package> version`, the releases page), never from memory. If the latest does not fit, take the most recent that works and say why. In an existing project, ask before a major upgrade.

**Server**: Go. Standard library first: `net/http`, `log/slog`, `testing`. A dependency only if it saves a lot of code (`go-chi/chi/v5` for routing, `go.yaml.in/yaml/v3` for config). One binary per `server/cmd/<name>/` folder, the code in `server/internal/`.

**Front** (`ui/`): React + Vite + TypeScript (strict).
- Style: Tailwind CSS + shadcn/ui (components copied into the project, free to edit), lucide-react icons. No MUI in a new project.
- Translation: i18next + react-i18next.
- Tests: Vitest + React Testing Library.
- Special cases: d3 for maps; Astro for a static site with no application; Electron (electron-vite) for a desktop app.

## Code

- **By domain**: one folder per business subject (`gift`, `calendar`, `mail`…), never a catch-all `utils`, `helpers` or `common`.
- **Server**, one responsibility per layer:
  - `internal/handler`: HTTP only (read the request, call the service, answer). No business rule.
  - `internal/<domain>`: the service and its business rules. Knows nothing of HTTP; its errors are codes.
  - `internal/store`: reading and writing the data, nothing else.
  - `cmd/<name>/main.go`: wires everything together, no logic.
- **Front**:
  - `pages/`: the screens, which assemble components;
  - `components/`: display, reusable;
  - `hooks/`: shared state and effects;
  - `lib/`: pure functions, no React;
  - `api/`: the only place that calls the server.
- **No duplication**: look for what exists before writing. A business rule, a constant or a type is defined in one place only. Two pieces of code that look alike but do not change for the same reason stay separate.
- **Simple**: no abstraction, option or interface "just in case". Short functions, explicit names, dead code removed.
- **Language**: everything in the repository is in English: names, comments, logs, help and messages of the Makefile and scripts, `CLAUDE.md`. Only translated texts (`fr.json`, the FR version of `docs/`) are in French.
- **Comments**: they say why, not what the code does.
- **Refactoring**: in a separate `refactor:` commit, with no change in behavior.

## Tests

- Mandatory. Server: `go test -race` with `testing`/`httptest`. UI: Vitest + Testing Library.
- UI: the screen first, the tests next. Run the app (`make dev`), show me the result and wait for my approval; only then write that screen's tests. This avoids rewriting tests at every visual touch-up.
- `make test` runs all of the project's tests.

## Every day

- `make` alone lists the commands. `make test` and `make lint` before a commit, and `npm run clean:code` in `ui/` if the page changed.
- This file stays under 200 lines. The details of a subject of the project's own go in `.claude/rules/<subject>.md`, with its `paths`; the history of decisions stays in git. Both are updated in the same commit as any change of command, make target, architecture or configuration.
- The page's dependencies: `make ui-install`, never a plain `npm install`. The shell has `NODE_ENV=production`, which removes the dev ones.
- The app's data is kept apart from the rest from the installation on, and never versioned:
  - `data/`: what cannot be made again (files written from the UI, imports, accounts). Saved whole every night (`mk/data.mk`).
  - `cache/`: what can be downloaded or computed again. Never saved: the app must work, or rebuild it, when it is empty.

## Git

- Commits in English, Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`, `ci:`. Short subject, in the imperative.
- `.gitignore`: `.env`, `/data/`, `/cache/`, `/backups/`, `.DS_Store`, `.claude/worktrees/`, `.claude/settings.local.json`, `node_modules/`, build folders.

## HangAIr

Development happens in HangAIr, which shows each project's images and notes.

- **Images**: what is to be shown to me (screenshot, image, PDF, export) is written in `.hangair/apercu/`, never in `~/Downloads` or `/tmp`, and its relative path is given in the answer. That folder is never committed: an image of the project goes in `brand/` or `docs/`.
- **Notes**: the things to do are in `../notes/<app>.md`, one line each, in French: `- [ ] P2 · à faire · créé le YYYY-MM-DD HH:MM · text`.
  - A problem or an idea found along the way, outside the request: do not handle it, add a line and tell me at the end.
  - Before adding, check that the note is not there already. Touch no other line.
  - No note for what is done right away, nor for a detail.
  - No notes file for this project: say so in the answer, do not create it.

## This project

**quarante** ("40 quarANte"): a birthday calendar of 40 gift cases for a single person, opened through a secret link. The admin sets each case's date and activates it: a case opens only once both are done.

### Good to know

- All the data is in one JSON file (`data/data.json`), with the version of its layout (`currentVersion` in `internal/store`): a change of layout raises it and converts the older files.
- Dates are always the server's, read in the `Indian/Reunion` time zone.
- The notebook's look is custom CSS, its colors the variables of `styles/base.css`. The shadcn/ui components (`components/ui/`) take them through `styles/tailwind.css`, where Tailwind's classes work: nowhere else, the pages have class names of their own.
- How an action went is said by a toast, the same on every page: `useAction` (`hooks/`) shows it through `components/Toasts` (shadcn/ui's Sonner), in the window open if there is one. Only a screen that could not load says so in place, with its retry button.
- No ESLint yet: `typescript-eslint` does not support TypeScript 7. Before each commit: `npm run clean:code` in `ui/`.
- The documentation site (`docs/`, `make docs`) is in French and English, its pictures per language in `docs/assets/images/<lang>/`. `make screenshots` takes them again, and the README's (`ui/scripts/screenshots.mjs`), from the made-up calendars versioned in `demo/fr` and `demo/en`: never from `data/`. Everything the docs are made from is versioned.

### Project-specific rules (they win over the shared rules)

- **Storage**: no database.
- **Mails**: the server writes them, in French or English (`internal/reminder/templates/`): it sends them on its own, with no page open to translate them. Everything else is translated by the front.
- Nothing new on the server side (route, migration, setting) without asking first.
