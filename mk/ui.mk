# mk/ui.mk -- the page: its dependencies, its build, its dev server, its tests.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# Optional, before the include:
#   UI_DIR  := ui                   the page's folder (package.json, package-lock.json)
#   API_PORT, UI_PORT               the dev server's ports (it passes /api to the API)
# The page's package.json gives the scripts: dev, build, typecheck, test.

UI_DIR   := $(call default,UI_DIR,ui)
API_PORT := $(call default,API_PORT,8080)
UI_PORT  := $(call default,UI_PORT,5175)

# The dependencies, installed the first time and when the lock file changes: the locked
# versions (npm ci), dev ones included whatever NODE_ENV says.
UI_DEPS := $(UI_DIR)/node_modules/.package-lock.json
$(UI_DEPS): $(UI_DIR)/package-lock.json
	$(call step,Page dependencies)
	@cd $(UI_DIR) && npm ci --include=dev --no-fund --no-audit --loglevel=error

##@ Setup

.PHONY: ui-install
ui-install: ## the page's dependencies, locked versions (npm ci)
	cd $(UI_DIR) && npm ci --include=dev --no-fund --no-audit

##@ Development

.PHONY: ui
ui: $(UI_DEPS) ## the page, checked and built → ui/dist/
	$(call step,Page)
	@cd $(UI_DIR) && npm run --silent build
	$(call ok,ui/dist/ ($$(du -sh $(UI_DIR)/dist | cut -f1 | tr -d ' ')))

.PHONY: dev-ui
dev-ui: $(UI_DEPS) ## the page alone in dev (http://localhost:UI_PORT), API on API_PORT
	cd $(UI_DIR) && API_PORT=$(API_PORT) UI_PORT=$(UI_PORT) npm run dev

##@ Quality

.PHONY: test-ui
test-ui: $(UI_DEPS) ## the page's types and tests (Vitest)
	cd $(UI_DIR) && npm run --silent typecheck && npm test --silent

.PHONY: lint-ui
lint-ui: $(UI_DEPS) ## the page's lint and format:check scripts, those package.json has
	cd $(UI_DIR) && npm run --silent --if-present lint && npm run --silent --if-present format:check

.PHONY: audit-ui
audit-ui: ## the known vulnerabilities of the page's dependencies, high ones and up (npm audit)
	cd $(UI_DIR) && npm audit --audit-level=high
