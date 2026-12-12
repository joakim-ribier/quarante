# mk/deploy.mk -- make deploy: from the Mac, everything the server runs, sent by rsync.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# On the server, in ~/$(DEPLOY_DIR):
#   dist/bin/     the binaries, built for its processor (found by ssh: uname -m)
#   dist/ui/      the page
#   dist/deploy/  deploy/ (systemd units, nginx sites, aliases.sh), filled in by make install
#   Makefile mk/ scripts/ .env.example   so that make install, restart… run there
#
# Optional, before the include:
#   DEPLOY_DIR   := quarante              default: $(APP)
#   DEPLOY_FILES := Makefile mk scripts   what goes to the folder itself
#   ARCHS        := amd64 arm64           make package: one archive for each processor

DEPLOY_DIR   := $(call default,DEPLOY_DIR,$(APP))
DEPLOY_FILES := $(call default,DEPLOY_FILES,Makefile mk scripts .env.example)
ARCHS        := $(call default,ARCHS,amd64 arm64)
VERSION      := $(call default,VERSION,dev)

##@ Deployment -- from the Mac

.PHONY: deploy
deploy: ## send binaries, page, deploy/, mk/, scripts and this Makefile to .env's server -- or HOST=…; then, over there: make restart
	@test -n "$(DEPLOY_HOST)" || $(call fail,No server: $(APP_UPPER)_DEPLOY_HOST in .env (make init) or HOST=…)
	$(call step,Server $(DEPLOY_HOST))
	@arch=$$(ssh $(DEPLOY_HOST) uname -m) || exit 1; \
	case $$arch in aarch64|arm64) goarch=arm64;; x86_64) goarch=amd64;; *) $(SAY_FAIL) "Unknown processor: $$arch"; exit 2;; esac; \
	echo "    processor $$arch → $$goarch"; \
	ssh $(DEPLOY_HOST) 'command -v rsync > /dev/null && command -v make > /dev/null || { sudo apt-get update -q && sudo apt-get install -y rsync make; }' && \
	$(MAKE) --no-print-directory build-linux ARCH=$$goarch && \
	$(SAY_STEP) "Sending to $(DEPLOY_HOST):$(DEPLOY_DIR)" && \
	ssh $(DEPLOY_HOST) "mkdir -p $(DEPLOY_DIR)/dist/bin $(DEPLOY_DIR)/dist/ui $(DEPLOY_DIR)/dist/deploy" && \
	rsync -az --delete --stats build/linux-$$goarch/ $(DEPLOY_HOST):$(DEPLOY_DIR)/dist/bin/ | sed -n 's/^Total transferred file size: /    binaries: /p'
	@rsync -az --delete --stats $(UI_DIR)/dist/ $(DEPLOY_HOST):$(DEPLOY_DIR)/dist/ui/ | sed -n 's/^Total transferred file size: /    page: /p'
	@rsync -az --delete deploy/ $(DEPLOY_HOST):$(DEPLOY_DIR)/dist/deploy/
	@rsync -az --delete $(wildcard $(DEPLOY_FILES)) $(DEPLOY_HOST):$(DEPLOY_DIR)/
	$(call ok,Sent -- on the server: $(APP)-restart (or make install the first time and when deploy/ changes))

# What CI publishes (.github/workflows/build.yml). An archive holds what make deploy sends,
# laid out as the server's folder: extracted in ~/$(DEPLOY_DIR), it is a deploy.
# dist/VERSION: the version and the commit it was built from.
.PHONY: package
package: ui ## one archive for each processor of ARCHS, and their checksums → build/package/ [VERSION=v1.0.0]
	@rm -rf build/package && mkdir -p build/package
	@for arch in $(ARCHS); do \
		$(MAKE) --no-print-directory build-linux-go ARCH=$$arch && \
		root=build/package/$$arch && mkdir -p $$root/dist && \
		cp -R build/linux-$$arch $$root/dist/bin && cp -R $(UI_DIR)/dist $$root/dist/ui && cp -R deploy $$root/dist/deploy && \
		cp -R $(wildcard $(DEPLOY_FILES)) $$root/ && \
		echo "$(VERSION) $(GIT_SHA)$(GIT_DIRTY)" > $$root/dist/VERSION && \
		COPYFILE_DISABLE=1 tar -czf build/package/$(APP)-linux-$$arch.tar.gz -C $$root . || exit 1; done
	@cd build/package && shasum -a 256 *.tar.gz > SHA256SUMS
	$(call ok,$(VERSION) ($(GIT_SHA)$(GIT_DIRTY)) in build/package/: $(foreach a,$(ARCHS),$(APP)-linux-$(a).tar.gz) SHA256SUMS)
