---
paths:
  - "Makefile"
  - ".env.example"
  - "deploy/**"
  - ".github/**"
  - "server/.golangci.yml"
  - "Dockerfile"
  - "docker/**"
  - "ui/package.json"
---

# Configuration and deployment

- The Makefile comes from the install repository (`mk/`, through `bootstrap.sh` then `make mk-update`). What is specific to the project goes in its `Makefile`.
- Each target has a `## …` description: `make` alone lists them by section.
- `.env` only if the project has settings: written by `make init`, never versioned; `.env.example` versioned, each variable commented.
- `deploy/`: systemd services, nginx configuration (HTTPS), server shortcuts (`<app>-restart`, `<app>-logs`, `<app>-status`…).

## Lint and CI

- CI runs the same commands as your machine: `make lint`, `make test`, `make build`, `make audit`, `make package`. A check is added in a make target, not in a workflow.
- Go: `golangci-lint`, at `GOLANGCI_VERSION` (`mk/go.mk`), locally as in CI (`make install-lint`).
- UI: ESLint + Prettier + `tsc --noEmit`; the `lint` and `format:check` scripts, which `make lint` runs; a `clean:code` script (typecheck + lint:fix + format) to run before each commit.
- Versions: Go's comes from `server/go.mod`, Node's from `.nvmrc`, never written in a workflow.
- Go: `server/go.mod` names the patch (`go 1.27.5`, not `go 1.27`). `cd server && go get go@latest` updates it, and fixes the standard library's vulnerabilities that `make audit` reports.
- `.github/workflows/` comes from the install repository:
  - `checks.yml`: lint, tests, build, known vulnerabilities, secrets in the history; on every push and pull request, and every Monday;
  - `build.yml`: called by the next two, one archive for each processor (`make package`), laid out as the server's folder, and their checksums;
  - `latest.yml`: the `latest` pre-release, published again when `main`'s checks are green, never without;
  - `release.yml`: a version, by pushing a tag: `git tag v1.0.0 && git push origin v1.0.0`.
- A false alarm of `gitleaks` is ignored in `.gitleaks.toml`, by path or by content, as narrowly as possible. Never by commit (`.gitleaksignore`): a rewritten history changes the ids. A real secret is first changed at its provider.
- In a workflow: read-only rights, widened for the one job that publishes; no third-party action (`actions/*` only); a value from outside (tag, branch, title) goes through `env`, never pasted in a command.

## Docker

Only if the project has a `Dockerfile`: it is for those who install the app elsewhere. Deleting it is enough to take Docker out of CI.

- A single image: nginx and the API side by side, as on the server, so no code to add to the app. `docker/start.sh` starts both; if one stops, the container stops and Docker starts it again.
- The image holds the binaries and the page make has just built: nothing is compiled in the `Dockerfile`, and no `RUN`. An account that is not root, data in `/data` only; it works with the rest of the disk read-only, but `/tmp`.
- `docker/nginx.conf` follows `deploy/quarante.nginx`: a rule (upload size, rate limit, header) is changed in both. `make test-docker` fails if the headers differ.
- `make docker-run` tries it here, `make test-docker` checks it (in CI too). `latest.yml` and `release.yml` publish it on `ghcr.io`, under the same name as the archives.
- No secret in the `Dockerfile` nor in the image: the settings are given at start.
- The README shows `docker run` with `--restart unless-stopped` and the port on `127.0.0.1`: HTTPS is done by a reverse proxy in front, which passes `Host`, `X-Forwarded-Proto` and `X-Real-IP`.
