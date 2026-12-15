<p align="center">
  <img src="brand/og-image.png" alt="40 quarANte: a handwritten 40 over yellow hatching, underlined in red, with a stamped AN, next to the name and its line, a year of little surprises, just for you" width="640">
</p>

# quarante

[![Checks](https://github.com/joakim-ribier/quarante/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/joakim-ribier/quarante/actions/workflows/checks.yml)
[![Latest](https://github.com/joakim-ribier/quarante/actions/workflows/latest.yml/badge.svg?branch=main)](https://github.com/joakim-ribier/quarante/releases/tag/latest)

📖 **[Documentation](https://joakim-ribier.github.io/quarante/en/)** ([en français](https://joakim-ribier.github.io/quarante/)): every screen, installation, configuration, backups.

"40 quarANte": a birthday calendar of 40 gift boxes, for a single person. She opens it through
a secret link, and discovers each gift on its day. Whoever gives them fills the boxes from
`/admin`, sets their dates and activates them: a box opens only once both are done.

![The calendar over its collage of photos: eight opened boxes, the ninth ready to open, the next ones still locked](readme/calendar.png)

- She can answer each gift with a heart, a few words and photos, and make a keepsake picture of it.
- A mail tells her when a box is ready, without a word about the gift.
- On a computer, photos of your memories can lie all around the calendar, as a collage of polaroids. On any screen, a button opens them as a pile, to go through one by one; another one, her keepsakes. On a computer, she can throw the pile onto the page and spread the photos on the table.
- Boxes can be swapped, inserted or removed, the next ones moving with their dates.
- In French and in English, on a phone as on a computer.

A Go API and a React page; all the data is in one JSON file and its photos, no database.

## Prerequisites

On the machine you develop on:

- Go 1.27.5
- Node 26 (or 24.15+, 22.22.2+)
- golangci-lint 2.16, for `make lint` (`make install-lint` installs it)
- make, and rsync to deploy
- Docker, for its image only (`make docker-run` tries it, at the address it shows)

## Makefile

`make` lists every command. To start:

```sh
make dev                   # the API and the page, on http://localhost:5175 (admin password: dev)
make link                  # the secret link, to open the calendar
```

## Testing

```sh
make test                  # every test: Go (race detector), then the page's types and Vitest
make lint                  # golangci-lint, then the page's format (Prettier)
make audit                 # the known vulnerabilities: govulncheck, npm audit
make test-docker           # the Docker image, built and started
```

Before a commit that touches the page: `npm run clean:code` in `ui/` (types, Prettier).

## Releases

On the repository's Releases page on GitHub:

- the versions: pushing a tag publishes one (`git tag v1.0.0 && git push origin v1.0.0`);
- `latest`, a pre-release: the last commit of `main` whose checks are green, replaced at each push.

Each one is an archive for the server's processor, laid out as its folder, and a Docker image,
`ghcr.io/joakim-ribier/quarante`, under the same name (`v1.0.0`, `latest`). `make deploy` does not
use them: it builds and sends the current code.

## Deployment

Two ways: [with Docker](#with-docker), on any machine that has it, or [on a Debian server](#on-a-debian-server),
from this repository, behind nginx. Either way the site needs a domain name and HTTPS: without it,
the browser does not keep the sessions.

### With Docker

```sh
docker run -d --name quarante --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v quarante:/data \
  -e QUARANTE_ADMIN_PASSWORD=… \
  -e QUARANTE_PUBLIC_URL=https://quarante.example.org \
  ghcr.io/joakim-ribier/quarante:latest
```

`latest` is the last commit of `main`; for a version, its tag instead: `:v1.0.0`. To change
version, the same command again, once the old container is gone; the data stays in the volume:

```sh
docker pull ghcr.io/joakim-ribier/quarante:v1.1.0
docker rm -f quarante      # the container only
```

The page and the API are on port 8080, the data in `/data`. HTTPS is up to you, with the reverse
proxy of your choice: it passes `Host` as it is, `X-Forwarded-Proto`, and the visitor's address in
`X-Real-IP` (the login attempts are limited per address). The other settings, the mails' among
them, are [below](#the-first-time).

Optional, to name the town where a photo was taken: unzip GeoNames'
[list](https://download.geonames.org/export/dump/cities1000.zip), then
`docker cp cities1000.txt quarante:/data/ && docker restart quarante`.

### On a Debian server

On the Internet, behind nginx, over HTTPS (Let's Encrypt). Nothing is built on the server: your
machine compiles, the server runs.

#### The server

quarante installs on a machine that is already set up, beside the other sites of its nginx: its
blocks are named, never `default_server`, and its port (7090) and nginx zones are its own. It needs:

- Debian, an account with `sudo`, SSH access by key;
- ports **22, 80 and 443** open (the machine's firewall and the host's);
- the domain name (`quarante.example.org`) pointed at it before `make install` (at Cloudflare:
  "DNS only", without the proxy).

`make install` sets up what quarante needs (nginx, certbot, acl), its service, its nightly backup,
its site and its certificate, then checks the page and the API from outside.

#### The first time

```sh
# Your machine
make init                  # QUARANTE_DEPLOY_HOST = the server's SSH alias; leave the rest empty
make deploy                # builds for the server's processor, sends everything to ~/quarante

# The server
cd ~/quarante
make init                  # the admin password (masked) and QUARANTE_DOMAIN; leave QUARANTE_DEPLOY_HOST empty
make install               # certificate, service, backups, nginx, checks: https://<domain>/admin
make places                # once: the list of towns (where photos were taken); then quarante-restart
quarante-link              # the secret link to send (after logging in again, or: . ~/.bashrc)
```

`.env` is never versioned nor sent by `make deploy`: each machine has its own (mode 600).

| Setting | Where | What |
| --- | --- | --- |
| `QUARANTE_ADMIN_PASSWORD` | server | `/admin`'s password: 12 characters at least (letters, digits, `-` and `_`); `make install` replaces it by its hash |
| `QUARANTE_DOMAIN` | server | its name on the Internet; the secret link is built on it |
| `QUARANTE_SMTP_HOST`, `_PORT`, `_USER`, `_PASSWORD` | server | the SMTP server of the mails (empty: no mail); port 587 (STARTTLS) by default |
| `QUARANTE_SMTP_FROM`, `_REPLY_TO` | server | the sender's address (default: the login), and where replies go (default: the sender) |
| `QUARANTE_DEPLOY_HOST` | your machine | the server's SSH alias for `make deploy`; `make deploy HOST=…` for another one |

#### Afterwards

```sh
make deploy                # your machine: builds, sends
quarante-restart           # the server: restarts the service
```

If `deploy/` changed (service, nginx) or the port: `quarante-install` instead, safe to run again.
`quarante-help` lists the server's shortcuts.

#### What runs

| | |
| --- | --- |
| `quarante.service` | the API, always on, on `127.0.0.1:7090` (the server only); it writes to `data/` only, and the photos' thumbnails to `cache/` |
| `quarante-backup.timer` | a full backup of `data/` every night at 4:00 into `backups/`, the latest 2 kept |
| nginx | the page, `/api/` passed to the API; HTTPS only, security headers, logins limited to 10 a minute per address; its log leaves out the secret link's token |

#### Mails

When an activated box opens, the server sends a mail to "Her email address" (Settings > Her):
the box's number and a button that opens it, nothing of the gift. One per box; a failed one is
tried again 10 minutes later. "Test the reminder" sends it to you, as she would get it.

Without `QUARANTE_SMTP_HOST`, nothing is sent; in development (`make dev`), mails are written to
the server's log instead.

#### Backups

`make backup` saves all of `data/` (`data.json`, `photos/`, and `originals/`, the photos as taken)
into a dated archive in `backups/`. An old one is deleted only once the new one is finished and
read back.

`make restore` puts the latest archive back (or `ARCHIVE=backups/…`): it stops the service, sets
the current data aside in `data.before-<date>`, then starts it again.

`make fetch-backups`, from your machine, copies the server's backups into `backups/`: the only copy
that survives the server's failure.

## License

[MIT](LICENSE).

The name of the town where a photo was taken comes from [GeoNames](https://www.geonames.org)
(the `cities1000` list), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
`make places` downloads it into `cache/`; without it, photos simply have no town.

The page's fonts: [Caveat](https://fonts.google.com/specimen/Caveat) and
[DM Sans](https://fonts.google.com/specimen/DM+Sans), under the
[SIL Open Font License 1.1](https://openfontlicense.org), and
[Special Elite](https://fonts.google.com/specimen/Special+Elite), under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The "AN" emoji
(`ui/src/styles/emoji-an.woff2`, made by `brand/emoji-an.py`) is drawn from Special Elite's letters,
modified, under the same license.

The photos in the screenshot come from [Unsplash](https://unsplash.com/license); the names and gifts
are made up.
