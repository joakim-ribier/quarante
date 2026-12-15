---
title: Development
nav_order: 9
permalink: /en/development.html
lang: en
nav_exclude: true
---

# Development

## Prerequisites

- Go 1.27.5
- Node 26 (or 24.15+, 22.22.2+)
- golangci-lint 2.16, for `make lint` (`make install-lint` installs it)
- make, and rsync to deploy
- Docker, for its image only
- Ruby and Jekyll, for this site only (`make docs`)

## Running it

```sh
make ui-install            # once: the page's dependencies
make dev                   # the API and the page: http://localhost:5175 (admin: dev)
make link                  # the secret link, to open her calendar
```

`NOW=2027-03-05T10:00:00+04:00 make dev` makes the server believe it is that day: to see a
ready box, a countdown or the last box without waiting.

## The architecture

```
server/
  cmd/quarante/        the binary: wires everything, no logic
  internal/handler/    HTTP only: reads the request, calls the service, answers
  internal/<domain>/   the rules: calendar, gift, reminder, session…
  internal/store/      reads and writes data/data.json, with its layout's version
ui/src/
  pages/               the screens: visitor/ (her calendar), admin/
  components/          display, reusable; decor/, the drawn things
  hooks/  lib/  api/   shared state; pure functions; the only calls to the server
```

- **No database**: one JSON file and its photos. A change of layout raises its version
  (`currentVersion` in `internal/store`) and converts the older files.
- **The mails** are written by the server, in French or English
  (`internal/reminder/templates/`): it sends them on its own, with no page open. Everything
  else is translated by the page (`ui/src/locales/`).
- **The notebook**: CSS of its own, its colours in `ui/src/styles/base.css`. The shadcn/ui
  components (`components/ui/`) take them over.

## Testing

```sh
make test                  # Go (race detector), then the types and Vitest
make lint                  # golangci-lint, then Prettier
```

Before a commit that touches the page: `npm run clean:code` in `ui/`.

## This site's pictures

`make screenshots` takes all of this site's pictures again, and the README's, from the demo
calendars versioned in `demo/fr/` and `demo/en/`: made-up names and photos from Unsplash. For
each, it starts the API and the page on free ports, with a copy of the folder, at a fixed date
where eight boxes are opened and the ninth ready. She first makes her keepsakes of boxes 2 to 4
there, as she would. Then it pictures each screen in the language set for her in that data, into
`docs/assets/images/<lang>/`; the English calendar also goes to `readme/`.

{: .note }
> Never `data/`: its photos and names are real. Everything these pictures are made from is
> versioned (`demo/`, `ui/scripts/screenshots.mjs`), to make them again the same.
> `ONLY=calendar,keepsake` takes only some of them again; `DEMO=<folder>`, from another calendar.
