# mk/common.mk -- what every project's Makefile shares: its name, .env, the messages, help.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# The project sets, before the include:
#   APP := quarante                 its name: services, nginx site, .env prefix, deploy folder
# Optional:
#   INIT_SECRETS := X_PASSWORD ...  make init: settings typed masked, never shown
#   INIT_MIN_SECRET := 12           make init: a secret's shortest length (0: any)
#
# Works with GNU Make 3.81 (macOS) as with 4.x (Debian).

# A setting's value: the Makefile's or the command line's, else its default -- never the
# shell's, so a variable exported for another project can't send a deploy elsewhere.
#   X := $(call default,X,value)
default = $(if $(filter undefined environment,$(firstword $(origin $(1)))),$(2),$($(1)))

ifndef APP
$(error APP not set: APP := <name> in the Makefile, before the includes)
endif

# The .env prefix: quarante → QUARANTE, axeos-dashboard → AXEOS_DASHBOARD.
APP_UPPER := $(shell echo '$(APP)' | tr 'a-z-' 'A-Z_')

# A setting of .env (make init), never of the shell: $(call env,QUARANTE_DOMAIN).
env = $(shell sed -n 's/^$(1)=//p' .env 2>/dev/null | tail -1)

# The two settings every project has: the server make deploy sends to (HOST=… on the
# command line for another, never the shell's HOST), and its name on the Internet (none:
# local network only).
DEPLOY_HOST := $(or $(if $(filter command,$(firstword $(origin HOST))),$(HOST)),$(call env,$(APP_UPPER)_DEPLOY_HOST))
DOMAIN      := $(call env,$(APP_UPPER)_DOMAIN)

# What each command says: a step under way, a step done, a stop. As recipe lines:
#   $(call step,Text)   $(call ok,Text)   @test … || $(call fail,Text)
# No comma in the text (make's argument separator). Inside a shell line, the same
# with SAY_STEP / SAY_OK / SAY_FAIL "text".
SAY_STEP := printf '\033[1;36m>>> %s\033[0m\n'
SAY_OK   := printf '\033[1;32m✓ %s\033[0m\n'
SAY_FAIL := printf '\033[1;31m✗ %s\033[0m\n'
step = @$(SAY_STEP) "$(1)"
ok   = @$(SAY_OK) "$(1)"
fail = { $(SAY_FAIL) "$(1)"; exit 2; }

INIT_SECRETS    := $(call default,INIT_SECRETS,)
INIT_MIN_SECRET := $(call default,INIT_MIN_SECRET,0)

.DEFAULT_GOAL := help

# The list of every "target: ## text", by section ("##@ Section"). The sections of HELP_ORDER
# first, in that order, then the others as the files give them (mk/'s, then the project's),
# Cleanup last; one of the same name gathers every file's targets.
HELP_FILES = $(filter-out $(firstword $(MAKEFILE_LIST)),$(MAKEFILE_LIST)) $(firstword $(MAKEFILE_LIST))
HELP_ORDER := Setup|Development|Quality|Deployment -- from the Mac|Server -- on the server, in its folder (what it runs is in dist/)

.PHONY: help
help: ## this list
	@awk -v o="$(HELP_ORDER)" 'BEGIN { FS = ":.*## "; n = split(o, order, "|"); for (i = 1; i <= n; i++) seen[order[i]] = 1; seen["Cleanup"] = 1 } \
		/^##@/ { s = substr($$0, 5); if (!(s in seen)) { seen[s] = 1; order[++n] = s }; next } \
		/^[a-z][a-zA-Z0-9_%-]*:.*## / { lines[s] = lines[s] sprintf("  \033[36m%-20s\033[0m %s\n", $$1, $$2) } \
		END { order[++n] = "Cleanup"; for (i = 1; i <= n; i++) if (lines[order[i]] != "") printf "\n\033[1m%s\033[0m\n%s", order[i], lines[order[i]] }' \
		$(HELP_FILES)

##@ Setup

.PHONY: init
init: ## write .env from .env.example, setting by setting; Enter keeps the value, "-" empties it
	@INIT_SECRETS='$(INIT_SECRETS)' INIT_MIN_SECRET='$(INIT_MIN_SECRET)' ./scripts/init.sh

# The services run as the account that runs make -- never root by a `sudo make`: the
# recipes call sudo themselves.
.PHONY: not-root
not-root:
	@[ "$$(id -u)" != 0 ] || $(call fail,Without sudo: make calls sudo itself (the services run as this account))
