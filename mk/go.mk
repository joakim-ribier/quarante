# mk/go.mk -- the Go side: every binary of server/cmd/, for this machine or a server.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# Optional, before the include:
#   SERVER_DIR  := server           the Go module
#   BINARIES    := api sync         default: every folder of $(SERVER_DIR)/cmd/
#   VERSION_VAR := github.com/…/internal/version.GitSHA   the commit baked in (-X); none: nothing
#   ARCH        := arm64            build-linux's processor when not given (amd64 by default)
#   GOLANGCI_VERSION := v2.16.0     the linter's, the same here and in CI
#   GOVULNCHECK_VERSION := v1.10.0

SERVER_DIR  := $(call default,SERVER_DIR,server)
BIN_DIR     := $(call default,BIN_DIR,build/bin)
BINARIES    := $(call default,BINARIES,$(notdir $(wildcard $(SERVER_DIR)/cmd/*)))
VERSION_VAR := $(call default,VERSION_VAR,)
ARCH        := $(call default,ARCH,amd64)

GOLANGCI_VERSION    := $(call default,GOLANGCI_VERSION,v2.16.0)
GOVULNCHECK_VERSION := $(call default,GOVULNCHECK_VERSION,v1.10.0)

GIT_SHA   := $(shell git rev-parse --short HEAD 2>/dev/null || echo dev)
GIT_DIRTY := $(shell git diff --quiet HEAD 2>/dev/null || echo -dirty)
GO_FLAGS  := -trimpath $(if $(VERSION_VAR),-ldflags "-X $(VERSION_VAR)=$(GIT_SHA)$(GIT_DIRTY)")

# Every binary of BINARIES into $(1), built for $(2) (GOOS=… GOARCH=…; none: this machine).
# No cgo: the same binary runs on any Linux, built from the Mac.
define go-build
	@mkdir -p $(1)
	@cd $(SERVER_DIR) && for bin in $(BINARIES); do \
		CGO_ENABLED=0 $(2) go build $(GO_FLAGS) -o $(CURDIR)/$(1)/$$bin ./cmd/$$bin || exit 1; \
		echo "    $(1)/$$bin ($$(du -h $(CURDIR)/$(1)/$$bin | cut -f1 | tr -d ' '))"; done
endef

##@ Development

.PHONY: build-go
build-go: ## the binaries of server/cmd/ for this machine → build/bin/ (and go vet)
	$(call step,Binaries $(BINARIES))
	$(call go-build,$(BIN_DIR))
	@cd $(SERVER_DIR) && go vet ./...

##@ Quality

.PHONY: test-go
test-go: ## Go tests (race detector)
	cd $(SERVER_DIR) && go vet ./... && go test -race ./...

.PHONY: lint-go
lint-go: ## golangci-lint (settings: server/.golangci.yml if there is one)
	cd $(SERVER_DIR) && golangci-lint run ./...

# Built from its source at that version, verified by Go's checksum database.
.PHONY: install-lint
install-lint: ## golangci-lint at the project's version, into Go's bin folder
	$(call step,golangci-lint $(GOLANGCI_VERSION))
	@go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_VERSION)

.PHONY: audit-go
audit-go: ## the known vulnerabilities the Go code reaches (govulncheck)
	cd $(SERVER_DIR) && go run golang.org/x/vuln/cmd/govulncheck@$(GOVULNCHECK_VERSION) ./...

.PHONY: fmt
fmt: ## gofmt + go mod tidy
	cd $(SERVER_DIR) && gofmt -w . && go mod tidy

##@ Deployment -- from the Mac

.PHONY: build-linux-go
build-linux-go:
	$(call step,Linux $(ARCH) binaries)
	$(call go-build,build/linux-$(ARCH),GOOS=linux GOARCH=$(ARCH))
