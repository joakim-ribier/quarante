---
title: Makefile
nav_order: 8
permalink: /en/makefile.html
lang: en
nav_exclude: true
---

# Makefile

`make` alone lists every command, by use. The most common ones:

## Developing

| Command | What it does |
| --- | --- |
| `make ui-install` | the page's dependencies, locked versions (`npm ci`) |
| `make dev` | the API and the page together, on `http://localhost:5175` (admin password: `dev`); `NOW=2027-01-17T10:00:00+04:00` to try another day |
| `make link` | the secret link, to open her calendar |
| `make build` | the binaries (`build/bin/`) and the page (`ui/dist/`) |

## Checking

| Command | What it does |
| --- | --- |
| `make test` | every test: Go (race detector), then the page's types and tests |
| `make lint` | golangci-lint, then the page's format (Prettier) |
| `make audit` | the known vulnerabilities: govulncheck, npm audit |
| `make test-docker` | the Docker image built, started and checked |

## Deploying, on the server

| Command | Where | What it does |
| --- | --- | --- |
| `make init` | anywhere | writes `.env`, setting by setting |
| `make deploy` | your machine | builds for the server and sends it everything; then over there `make restart` |
| `make install` | server | the first time, and when `deploy/` changes: certificate, service, nginx, shortcuts |
| `make restart` | server | restarts the service and checks |
| `make status`, `make logs` | server | the services' state; their logs, live |
| `make places` | server | the list of towns, once per machine |

## The data

| Command | What it does |
| --- | --- |
| `make backup`, `make restore` | see [Backups]({{ '/en/backups.html' | relative_url }}) |
| `make fetch-backups` | from your machine: copies the server's backups |

## The documentation

| Command | What it does |
| --- | --- |
| `make docs` | this site locally, on `http://localhost:4000`, rebuilt on every change |
| `make screenshots` | takes this site's and the README's pictures again, from the demo calendars in `demo/` |
