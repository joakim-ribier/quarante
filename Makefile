# quarante: run it locally (the Go API and the Vite dev server), deploy it from the Mac,
# install and run it on the server (systemd, nginx, HTTPS). The commands themselves are in
# mk/ (the INSTALL repository, make mk-update): here, what is quarante's own.

APP := quarante

# The admin password in local development.
ADMIN_PASSWORD ?= dev
# Ports: the API, and the UI (Vite proxies /api to the API).
API_PORT := 8080
UI_PORT  := 5175
# A fixed "now" to try any day, e.g. NOW=2027-01-17T10:00:00+04:00; empty: the real time.
NOW ?=

# The API in development (make dev, dev-api). data/: data.json, photos/, originals/, saved
# every night on the server; cache/: the list of towns (make places), the photos'
# thumbnails. See mk/data.mk.
DEV_API_ENV = QUARANTE_DEV=1 \
	QUARANTE_ADMIN_PASSWORD=$(ADMIN_PASSWORD) \
	QUARANTE_ADDR=127.0.0.1:$(API_PORT) \
	QUARANTE_DATA=$(DATA_DIR) \
	QUARANTE_CACHE=$(CACHE_DIR) \
	QUARANTE_PLACES=$(CACHE_DIR)/cities1000.txt \
	QUARANTE_PUBLIC_URL=http://localhost:$(UI_PORT) \
	QUARANTE_NOW=$(NOW)

# The image started here (make docker-run, test-docker).
DOCKER_ENV := QUARANTE_DEV=1 QUARANTE_ADMIN_PASSWORD=$(ADMIN_PASSWORD)

# make init: typed masked, never shown; 12 characters at least, as the server
# (internal/config: minPasswordLen).
INIT_SECRETS    := QUARANTE_ADMIN_PASSWORD QUARANTE_SMTP_PASSWORD
INIT_MIN_SECRET := 12

# On the server: the API's port, its own machine only (nginx passes /api/ to it). Not
# a common one, so as to share the machine with other sites. Written into deploy/'s files
# by make install: change it here only.
SERVER_API_PORT := 7090

# On the server: what make install wants, adds and checks.
DOMAIN_REQUIRED := 1
INSTALL_REQUIRE := QUARANTE_ADMIN_PASSWORD
INSTALL_EXTRA   := places-hint
NGINX_EXTRA     := quarante-limits.nginx:/etc/nginx/conf.d/quarante-limits.conf
CHECK_URLS      := /=200 /api/health=200 /api/calendar=401

# The server's processor: the only one make package builds an archive for.
ARCHS := amd64

include mk/common.mk mk/data.mk mk/go.mk mk/ui.mk mk/dev.mk mk/deploy.mk mk/docker.mk mk/server.mk mk/update.mk

# The visitor's secret link: on the Internet, or on the dev server.
LINK_BASE = $(if $(DOMAIN),https://$(DOMAIN),http://localhost:$(UI_PORT))

##@ Quarante

.PHONY: link
link: ## the secret link to send (the birthday person's)
	@token=$$(sed -n 's/^ *"visitorToken": *"\([^"]*\)".*/\1/p' $(DATA_DIR)/data.json) && \
		test -n "$$token" && echo "$(LINK_BASE)/?k=$$token"

# Run on its own before the services (re)start on the server, so that a password typed in
# make init never stays in clear. Nothing to do once hashed, nor without .env's password.
.PHONY: hash-password
hash-password: ## .env's admin password replaced by its hash (make install and restart do it)
	@password=$$(sed -n 's/^QUARANTE_ADMIN_PASSWORD=//p' .env 2>/dev/null | tail -1); \
	case "$$password" in \
		''|'$$2'*) ;; \
		*) hash=$$(printf '%s' "$$password" | dist/bin/quarante hash-password) && umask 077 && \
			sed "s|^QUARANTE_ADMIN_PASSWORD=.*|QUARANTE_ADMIN_PASSWORD=$$hash|" .env > .env.hashed && \
			mv .env.hashed .env && $(SAY_OK) "Admin password hashed in .env" ;; \
	esac

install install-services restart: hash-password

# GeoNames' towns of 1,000 people or more (CC BY 4.0, https://www.geonames.org). Once per
# machine, apart from install: the service reads it when it starts (then quarante-restart).
PLACES_URL := https://download.geonames.org/export/dump/cities1000.zip

.PHONY: places
places: ## download the list of towns into CACHE_DIR (once per machine), to name where the photos were taken
	$(call step,List of towns (GeoNames) → $(CACHE_DIR))
	@command -v curl > /dev/null && command -v unzip > /dev/null || sudo apt-get install -y curl unzip
	@mkdir -p $(CACHE_DIR)
	@curl -fSL --progress-bar -o $(CACHE_DIR)/cities1000.zip $(PLACES_URL)
	@unzip -o -q $(CACHE_DIR)/cities1000.zip cities1000.txt -d $(CACHE_DIR) && rm $(CACHE_DIR)/cities1000.zip
	$(call ok,$$(wc -l < $(CACHE_DIR)/cities1000.txt | tr -d ' ') towns -- on the server: quarante-restart to have them read)

# Run by make install (INSTALL_EXTRA).
.PHONY: places-hint
places-hint:
	@test -f $(CACHE_DIR)/cities1000.txt || printf '    (no list of towns: make places once to name where the photos were taken)\n'

##@ Documentation

.PHONY: docs
docs: ## the documentation site (docs/) locally, rebuilt on every change
	cd docs && jekyll serve --livereload

# Never from data/: its photos and names are real. The pictures are in the language set
# for her in each demo's data (Settings > Her): demo/fr and demo/en, made-up names and
# Unsplash photos. The README shows the English calendar.
DEMO ?= demo/fr demo/en
.PHONY: screenshots
screenshots: $(UI_DEPS) ## the docs' and README's pictures, from the calendars of made-up data in demo/ [DEMO=<folder>] [ONLY=calendar,…]
	@for d in $(abspath $(DEMO)); do cd $(CURDIR)/$(UI_DIR) && node scripts/screenshots.mjs $$d $(CURDIR)/docs/assets/images $(ONLY) || exit 1; done
	@test ! -f docs/assets/images/en/calendar.png || cp docs/assets/images/en/calendar.png readme/calendar.png
