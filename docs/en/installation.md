---
title: Installation
nav_order: 5
permalink: /en/installation.html
lang: en
nav_exclude: true
---

# Installation

Two ways: [with Docker](#with-docker), on any machine that has it, or
[on a Debian server](#on-a-debian-server), from the repository, behind nginx. Either way it
needs a domain name and HTTPS: without them, the browser does not keep the sessions.

## With Docker

```sh
docker run -d --name quarante --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v quarante:/data \
  -e QUARANTE_ADMIN_PASSWORD=… \
  -e QUARANTE_PUBLIC_URL=https://quarante.example.org \
  ghcr.io/joakim-ribier/quarante:latest
```

The page and the API are on port 8080, the data in `/data` (the `quarante` volume).
`latest` is `main`'s last commit; for a published version, its tag: `:vX.Y.Z`.

**HTTPS** is up to you, with the reverse proxy of your choice: it passes `Host` as it is,
`X-Forwarded-Proto`, and the visitor's address in `X-Real-IP` (login attempts are limited
per address).

**Changing version**: the same command, once the old container is gone; the data stays in the
volume.

```sh
docker pull ghcr.io/joakim-ribier/quarante:vX.Y.Z
docker rm -f quarante      # the container only, not the volume
```

**The towns**, optional, to name where photos were taken: unzip
[GeoNames' list](https://download.geonames.org/export/dump/cities1000.zip), then
`docker cp cities1000.txt quarante:/data/ && docker restart quarante`.

## On a Debian server

On the Internet, behind nginx, over HTTPS (Let's Encrypt). Nothing is built on the server: your
machine compiles, the server runs.

### The server

quarante installs on a machine already set up, beside the other sites of its nginx: its blocks
are named, never `default_server`, and its port (7090) and nginx zones are its own. It needs:

- Debian, an account with `sudo`, SSH access by key;
- ports **22, 80 and 443** open (the machine's firewall and the host's);
- the domain name (`quarante.example.org`) pointed at it before `make install` (at
  Cloudflare: "DNS only", without the proxy).

### The first time

```sh
# Your machine
make init                  # QUARANTE_DEPLOY_HOST = the server's SSH alias; the rest empty
make deploy                # builds for the server's processor, sends everything to ~/quarante

# The server
cd ~/quarante
make init                  # the admin password (masked) and QUARANTE_DOMAIN
make install               # certificate, service, backups, nginx, checks
make places                # once: the list of towns; then quarante-restart
quarante-link              # the secret link to send her
```

`make install` installs what is needed (nginx, certbot, acl), the service, the nightly backup,
the site and its certificate, then checks the page and the API from outside. The admin is then
at `https://<domain>/admin`.

### Afterwards

```sh
make deploy                # your machine: builds, sends
quarante-restart           # the server: restarts the service
```

If `deploy/` changed (service, nginx) or the port: `quarante-install` instead, safe to run
again. `quarante-help` lists the server's shortcuts.

### What runs

| What | What it does |
| --- | --- |
| `quarante.service` | the API, always on, on `127.0.0.1:7090` (the server only); it writes to `data/` only, and the photos' thumbnails to `cache/` |
| `quarante-backup.timer` | a full backup of `data/` every night at 4:00 into `backups/`, the latest 2 kept |
| nginx | the page, `/api/` passed to the API; HTTPS only, security headers, 10 login attempts a minute per address; its log leaves out the secret link's token |
