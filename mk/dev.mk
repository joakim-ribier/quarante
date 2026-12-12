# mk/dev.mk -- the commands of every day, gathering go.mk and ui.mk: build, test, lint, dev, clean.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
# Included after go.mk and ui.mk.
#
# Optional, before the include:
#   DEV_API_ENV := X_DEV=1 X_ADDR=127.0.0.1:$(API_PORT)   the API's settings in dev
#   DEV_API     := cd server && go run ./cmd/x             default: the binary named $(APP)

DEV_API_ENV := $(call default,DEV_API_ENV,)
DEV_API     := $(call default,DEV_API,cd $(SERVER_DIR) && $(DEV_API_ENV) go run ./cmd/$(APP))

##@ Development

.PHONY: dev
dev: $(UI_DEPS) ## the API and the page together, http://localhost:UI_PORT (Ctrl+C stops both)
	@trap 'kill 0' INT TERM EXIT; \
		$(MAKE) --no-print-directory dev-api & \
		$(MAKE) --no-print-directory dev-ui & \
		wait

.PHONY: dev-api
dev-api: ## the API alone, in dev (go run)
	$(DEV_API)

.PHONY: build
build: build-go ui ## the binaries (build/bin/) and the page (ui/dist/)

##@ Quality

.PHONY: test
test: test-go test-ui ## every test: Go, then the page

.PHONY: lint
lint: lint-go lint-ui ## every check of the code: golangci-lint, then the page's lint and format

.PHONY: audit
audit: audit-go audit-ui ## the known vulnerabilities, of the Go code and of the page's dependencies

##@ Deployment -- from the Mac

.PHONY: build-linux
build-linux: build-linux-go ui ## the binaries for Linux (ARCH=amd64 by default, arm64) → build/linux-ARCH/, and the page

##@ Cleanup

.PHONY: clean
clean: ## remove build/ and ui/dist/ (keeps the data)
	rm -rf build $(UI_DIR)/dist
