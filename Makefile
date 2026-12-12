# quarante: run it locally (the Go API and the Vite dev server), deploy it from the Mac,
# install and run it on the server (systemd, nginx, HTTPS). The commands themselves are in
# mk/ (the INSTALL repository, make mk-update): here, what is quarante's own.

APP := quarante

# On the server: the API's port, its own machine only (nginx passes /api/ to it). Not a
# common one, so as to share the machine with other sites. Written into deploy/'s files
# by make install: change it here only.
SERVER_API_PORT := 7100

# The server's processor when not found by ssh (make build-linux): amd64 (a VPS), arm64 (a Pi).
ARCH := amd64

# The API in development (make dev, dev-api). Its data in data/ (saved every night on the
# server); what can be downloaded or computed again in cache/ (never saved): mk/data.mk.
DEV_API_ENV = QUARANTE_DEV=1 QUARANTE_ADDR=127.0.0.1:$(API_PORT) \
	QUARANTE_DATA=$(DATA_DIR) QUARANTE_CACHE=$(CACHE_DIR)

# The image started here (make docker-run, test-docker).
DOCKER_ENV := QUARANTE_DEV=1 QUARANTE_ADMIN_PASSWORD=dev

# make init: typed masked, never shown; 12 characters at least.
INIT_SECRETS    := QUARANTE_ADMIN_PASSWORD
INIT_MIN_SECRET := 12

# On the server: deploy/'s units, those started; what make install wants, and checks.
UNITS           := quarante.service
STARTED         := quarante.service
DOMAIN_REQUIRED := 1
INSTALL_REQUIRE := QUARANTE_ADMIN_PASSWORD
CHECK_URLS      := /=200 /api/health=200

include mk/common.mk mk/data.mk mk/go.mk mk/ui.mk mk/dev.mk mk/deploy.mk mk/docker.mk mk/server.mk mk/update.mk

##@ quarante

# quarante's own targets here, "target: ## text" to have them in make help.
