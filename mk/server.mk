# mk/server.mk -- on the server, in its folder: systemd units, nginx site, HTTPS certificate,
# shortcuts; then start, stop, check. What it runs is in dist/ (make deploy).
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# The project sets, before the include:
#   SERVER_API_PORT := 7090         the API's port, this machine only (nginx passes /api/)
#   UNITS   := x.service x-backup.service x-backup.timer   deploy/'s units, all installed
#   STARTED := x.service x-backup.timer                   those enabled and started
# Optional:
#   DOMAIN_REQUIRED := 1            make install refuses without $(APP_UPPER)_DOMAIN
#   INSTALL_REQUIRE := X_ADMIN_PASSWORD   other settings of .env make install wants
#   INSTALL_DIRS    := $(CURDIR)/data     folders made before the services start
#   INSTALL_EXTRA   := install-mdns       targets make install runs too, after nginx
#   NGINX_SITE      := x.nginx            deploy/'s site (default $(APP).nginx; none: no site)
#   NGINX_EXTRA     := x-limits.nginx:/etc/nginx/conf.d/x-limits.conf   more files, src:dest
#   CHECK_URLS      := /=200 /api/x=401   make check: path=code expected, through PUBLIC_URL
#   PUBLIC_URL      := https://…          default: https://DOMAIN, else http://localhost
#   STATUS_EXTRA    := status-data        targets make status runs after its own lines
#   RENDER_EXTRA    := -e 's|@X@|y|g'     more sed replacements in deploy/'s files
#   RENDER_PRE      := awk '…'            a filter each file goes through before sed
#   PORTS_OPEN      := 80 443             a reminder in install-certificate's error

SERVER_API_PORT := $(call default,SERVER_API_PORT,8080)
UNITS           := $(call default,UNITS,$(APP).service)
STARTED         := $(call default,STARTED,$(UNITS))
SERVICES        := $(call default,SERVICES,$(filter %.service,$(STARTED)))
DOMAIN_REQUIRED := $(call default,DOMAIN_REQUIRED,)
INSTALL_REQUIRE := $(call default,INSTALL_REQUIRE,)
INSTALL_DIRS    := $(call default,INSTALL_DIRS,)
INSTALL_EXTRA   := $(call default,INSTALL_EXTRA,)
NGINX_SITE      := $(call default,NGINX_SITE,$(APP).nginx)
NGINX_EXTRA     := $(call default,NGINX_EXTRA,)
ACME_SITE       := $(call default,ACME_SITE,$(APP)-acme.nginx)
CHECK_URLS      := $(call default,CHECK_URLS,)
PUBLIC_URL      := $(call default,PUBLIC_URL,$(if $(DOMAIN),https://$(DOMAIN),http://localhost))
STATUS_EXTRA    := $(call default,STATUS_EXTRA,)
RENDER_EXTRA    := $(call default,RENDER_EXTRA,)
RENDER_PRE      := $(call default,RENDER_PRE,cat)

# A file with its @…@ filled in: this folder, its user, the domain, the port; render: one of
# dist/deploy/.
render = $(call render-file,dist/deploy/$(1))
render-file = $(RENDER_PRE) $(1) | sed -e 's|@APP@|$(APP)|g' -e 's|@DEPLOY_DIR@|$(CURDIR)|g' \
	-e 's|@DEPLOY_USER@|$(shell id -un)|g' -e 's|@DOMAIN@|$(DOMAIN)|g' -e 's|@API_PORT@|$(SERVER_API_PORT)|g' \
	$(RENDER_EXTRA)

##@ Server -- on the server, in its folder (what it runs is in dist/)

.PHONY: install
install: not-root ## first time, and when deploy/ changed: certificate, services, nginx, shortcuts; all (re)started and checked
	@test -f .env || $(call fail,No .env: make init)
	@$(if $(DOMAIN_REQUIRED),test -n "$(DOMAIN)" || $(call fail,$(APP_UPPER)_DOMAIN is empty: make init),true)
	@$(foreach k,$(INSTALL_REQUIRE),test -n "$(call env,$(k))" || $(call fail,$(k) is empty: make init);) true
	@test -n "$(wildcard dist/bin/*)" || $(call fail,No binary in dist/bin: make deploy from the Mac)
	$(call step,nginx)
	@# /usr/sbin: not in a plain account's PATH on Debian.
	@test -x /usr/sbin/nginx || sudo apt-get install -y nginx
	$(call ok,nginx $$(/usr/sbin/nginx -v 2>&1 | cut -d/ -f2))
	@$(if $(DOMAIN),$(MAKE) --no-print-directory install-certificate,true)
	@$(MAKE) --no-print-directory install-services
	@$(if $(NGINX_SITE),$(MAKE) --no-print-directory install-nginx,true)
	@$(foreach t,$(INSTALL_EXTRA),$(MAKE) --no-print-directory $(t) &&) true
	@$(MAKE) --no-print-directory install-aliases
	@$(if $(CHECK_URLS),$(MAKE) --no-print-directory check,true)
	$(call ok,Up: $(PUBLIC_URL) -- $(APP)-help for the shortcuts)

# The certificate (Let's Encrypt), by a file nginx serves on port 80: until it's there,
# nginx answers that alone for this name ($(ACME_SITE)); certbot's timer renews it,
# nginx reloaded then. The machine itself -- its firewall (22, 80, 443), its updates --
# is the server's own set-up, not the project's.
.PHONY: install-certificate
install-certificate: not-root ## DOMAIN's HTTPS certificate (Let's Encrypt), renewed on its own
	@test -n "$(DOMAIN)" || $(call fail,$(APP_UPPER)_DOMAIN is empty: make init)
	$(call step,HTTPS certificate of $(DOMAIN))
	@command -v certbot > /dev/null || sudo apt-get install -y certbot
	@if sudo test -f /etc/letsencrypt/live/$(DOMAIN)/fullchain.pem; then \
		$(SAY_OK) "Already there -- until $$(sudo openssl x509 -enddate -noout -in /etc/letsencrypt/live/$(DOMAIN)/fullchain.pem | cut -d= -f2)"; else \
		sudo mkdir -p /var/www/letsencrypt && \
		$(call render,$(ACME_SITE)) | sudo tee /etc/nginx/sites-available/$(APP) > /dev/null && \
		sudo ln -sf /etc/nginx/sites-available/$(APP) /etc/nginx/sites-enabled/$(APP) && \
		sudo nginx -t -q && sudo systemctl reload nginx && \
		sudo certbot certonly --webroot -w /var/www/letsencrypt -d $(DOMAIN) --non-interactive --agree-tos \
			--register-unsafely-without-email --deploy-hook "systemctl reload nginx" --quiet && \
		$(SAY_OK) "Obtained -- renewed on its own (certbot.timer)" || \
		{ $(SAY_FAIL) "Failed: does $(DOMAIN) point to this server (ports 80 and 443 open)?"; exit 2; }; fi

.PHONY: install-nginx
install-nginx: not-root ## dist/deploy/'s nginx site (domain, port, folder) written into /etc/nginx, checked and reloaded
	$(call step,nginx site $(APP))
	@# nginx (www-data) through the home folder to dist/ui -- closed to others on Debian 13 --,
	@# allowed to pass only, nothing listed; no other account gets in.
	@command -v setfacl > /dev/null || sudo apt-get install -y acl
	@sudo setfacl -m u:www-data:x $(HOME)
	@for f in $(NGINX_EXTRA); do \
		$(call render,$${f%%:*}) | sudo tee $${f#*:} > /dev/null || exit 1; done
	@$(call render,$(NGINX_SITE)) | sudo tee /etc/nginx/sites-available/$(APP) > /dev/null
	@sudo ln -sf /etc/nginx/sites-available/$(APP) /etc/nginx/sites-enabled/$(APP)
	@sudo nginx -t -q || $(call fail,nginx configuration refused (sudo nginx -t))
	@sudo systemctl reload nginx
	$(call ok,Written and reloaded: /etc/nginx/sites-available/$(APP))

.PHONY: install-services
install-services: not-root ## dist/deploy/'s systemd units installed, enabled and (re)started
	$(call step,Services $(STARTED))
	@$(if $(INSTALL_DIRS),mkdir -p $(INSTALL_DIRS),true)
	@for u in $(UNITS); do \
		$(call render,$$u) > /tmp/$$u \
		&& sudo install -m 644 /tmp/$$u /etc/systemd/system/ && rm /tmp/$$u || exit 1; done
	@sudo systemctl daemon-reload
	@sudo systemctl enable --quiet $(STARTED)
	@# restart, not start: a path or timer unit keeps what it had until restarted.
	@sudo systemctl restart $(STARTED)
	@$(MAKE) --no-print-directory is-up

# One line in ~/.bashrc, added once: the $(APP)-* shortcuts (deploy/aliases.sh, which loads
# mk/aliases.sh) at every login.
ALIASES_LINE := [ -f $(CURDIR)/dist/deploy/aliases.sh ] && . $(CURDIR)/dist/deploy/aliases.sh
.PHONY: install-aliases
install-aliases: ## the APP-* shortcuts (APP-help) at every login
	$(call step,Shortcuts $(APP)-*)
	@grep -qF '$(ALIASES_LINE)' ~/.bashrc 2>/dev/null \
		&& $(SAY_OK) "Already loaded by ~/.bashrc ($(APP)-help)" \
		|| { echo '$(ALIASES_LINE)' >> ~/.bashrc && $(SAY_OK) "Added to ~/.bashrc -- log in again or: . ~/.bashrc ; then $(APP)-help"; }

# Each service running, a few seconds after a (re)start; else its last lines of log.
.PHONY: is-up
is-up:
	@sleep 2; for s in $(SERVICES); do \
		systemctl is-active --quiet $$s && $(SAY_OK) "$$s is running" \
		|| { $(SAY_FAIL) "$$s is not running -- its last lines:"; journalctl -u $$s -n 15 --no-pager; exit 2; }; done

.PHONY: check
check: ## check from outside, through PUBLIC_URL, that each address of CHECK_URLS answers what it should
	$(call step,Checking $(PUBLIC_URL))
	@# Up to 5 tries a second apart: just after a reload, nginx may drop the first ones.
	@for i in 1 2 3 4 5; do \
		got=; bad=; for c in $(CHECK_URLS); do \
			code=$$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$(PUBLIC_URL)$${c%=*}"); \
			got="$$got $${c%=*} $$code ;"; [ "$$code" = "$${c##*=}" ] || bad=1; done; \
		[ -z "$$bad" ] && break; sleep 1; done; \
	if [ -z "$$bad" ]; then $(SAY_OK) "$$got"; \
	else $(SAY_FAIL) "$$got expected: $(CHECK_URLS) -- $(APP)-logs"; exit 2; fi

.PHONY: restart
restart: not-root ## after a deploy: restart the services and check (deploy/ changed: make install)
	$(call step,Restarting)
	@sudo systemctl restart $(SERVICES)
	@$(MAKE) --no-print-directory is-up
	@$(if $(CHECK_URLS),$(MAKE) --no-print-directory check,true)

.PHONY: stop
stop: not-root ## stop everything, until make start (or a reboot)
	$(call step,Stopping)
	@sudo systemctl stop $(STARTED) $(filter %.service,$(UNITS))
	$(call ok,Stopped -- until $(APP)-start)

.PHONY: start
start: not-root ## start everything again after make stop
	$(call step,Starting)
	@sudo systemctl start $(STARTED)
	@$(MAKE) --no-print-directory is-up

.PHONY: disable
disable: stop ## stop everything and keep it from starting again, even at boot -- until make enable
	@sudo systemctl disable --quiet $(STARTED)
	$(call ok,Disabled -- until $(APP)-enable)

.PHONY: enable
enable: not-root ## after make disable: everything started again, and at boot
	@sudo systemctl enable --quiet --now $(STARTED)
	@$(MAKE) --no-print-directory is-up

.PHONY: status
status: ## the services' state and the timers' next runs
	@for s in $(SERVICES); do systemctl is-active --quiet $$s \
		&& $(SAY_OK) "$$s running since $$(systemctl show -p ActiveEnterTimestamp --value $$s)" \
		|| $(SAY_FAIL) "$$s is not running: $(APP)-logs"; done
	@$(if $(filter %.timer,$(UNITS)),systemctl --no-pager list-timers $(filter %.timer,$(UNITS)),true)
	@$(if $(STATUS_EXTRA),$(MAKE) --no-print-directory $(STATUS_EXTRA),true)

.PHONY: logs
logs: ## all of APP's logs, live (Ctrl+C)
	$(call step,Logs of $(APP) (Ctrl+C to quit))
	@journalctl -f $(addprefix -u ,$(UNITS))
