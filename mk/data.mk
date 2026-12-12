# mk/data.mk -- the app's data: its folders, and a full backup every night on the server.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
# Included right after common.mk: the settings of the others (DEV_API_ENV, make install's)
# use its folders. An app with no data of its own (a static site) leaves this file out.
#
#   data/     what nothing can give back: saved whole, every night
#   cache/    what can be downloaded or computed again: never saved, free to delete
#   backups/  the archives
#
# Optional, before the include:
#   DATA_DIR, CACHE_DIR, BACKUP_DIR   default: those folders, in the project's
#   BACKUP_KEEP := 2                  how many archives stay

DATA_DIR    := $(call default,DATA_DIR,$(CURDIR)/data)
CACHE_DIR   := $(call default,CACHE_DIR,$(CURDIR)/cache)
BACKUP_DIR  := $(call default,BACKUP_DIR,$(CURDIR)/backups)
BACKUP_KEEP := $(call default,BACKUP_KEEP,2)

# make install: the folders made, the nightly backup set up; make status: its state.
INSTALL_DIRS  := $(call default,INSTALL_DIRS,) $(DATA_DIR) $(CACHE_DIR) $(BACKUP_DIR)
INSTALL_EXTRA := $(call default,INSTALL_EXTRA,) install-backup
STATUS_EXTRA  := $(call default,STATUS_EXTRA,) status-backup

LATEST_BACKUP = $(shell ls -1t $(BACKUP_DIR)/$(APP)-[0-9]*.tar.gz 2>/dev/null | head -1)

##@ Data

.PHONY: backup
backup: ## save data/ whole in backups/, now (on the server: every night too); the latest BACKUP_KEEP stay
	$(call step,Backup of $(DATA_DIR))
	@./mk/backup.sh $(APP) $(DATA_DIR) $(BACKUP_DIR) $(BACKUP_KEEP) || $(call fail,Backup failed -- the previous ones are untouched)

# The data there is set aside, never deleted: data.before-<date>, to remove by hand.
.PHONY: restore
restore: ## put the latest archive back in data/ -- or ARCHIVE=backups/…; the data there is set aside
	@test -n "$(or $(ARCHIVE),$(LATEST_BACKUP))" || $(call fail,No archive in $(BACKUP_DIR))
	$(call step,Restoring $(or $(ARCHIVE),$(LATEST_BACKUP)))
	@if command -v systemctl > /dev/null; then sudo systemctl stop $(STARTED); fi
	@./mk/restore.sh "$(or $(ARCHIVE),$(LATEST_BACKUP))" $(DATA_DIR); restored=$$?; \
	if command -v systemctl > /dev/null; then sudo systemctl start $(STARTED) && $(MAKE) --no-print-directory is-up || exit 2; fi; \
	[ $$restored = 0 ] || $(call fail,Not restored -- the data is as it was)

# No --delete: a server set up again, its backups/ empty, must not empty the Mac's.
.PHONY: fetch-backups
fetch-backups: ## from the Mac: copy the server's backups into backups/ here (a copy off the server)
	@test -n "$(DEPLOY_HOST)" || $(call fail,No server: $(APP_UPPER)_DEPLOY_HOST in .env (make init) or HOST=…)
	$(call step,Backups of $(DEPLOY_HOST) → $(BACKUP_DIR))
	@mkdir -p $(BACKUP_DIR) && chmod 700 $(BACKUP_DIR)
	@rsync -a --include='$(APP)-*.tar.gz' --exclude='*' $(DEPLOY_HOST):$(DEPLOY_DIR)/backups/ $(BACKUP_DIR)/
	@latest=$$(ls -1t $(BACKUP_DIR)/$(APP)-[0-9]*.tar.gz 2>/dev/null | head -1); \
	test -n "$$latest" && $(SAY_OK) "Latest: $$latest" || $(call fail,No backup on the server)

# Run by make install (INSTALL_EXTRA).
.PHONY: install-backup
install-backup: not-root
	$(call step,Backup every night)
	@for u in backup.service backup.timer; do \
		$(call render-file,mk/$$u) > /tmp/$(APP)-$$u \
		&& sudo install -m 644 /tmp/$(APP)-$$u /etc/systemd/system/ && rm /tmp/$(APP)-$$u || exit 1; done
	@sudo systemctl daemon-reload
	@sudo systemctl enable --quiet $(APP)-backup.timer
	@sudo systemctl restart $(APP)-backup.timer
	$(call ok,Next: $$(systemctl show -p NextElapseUSecRealtime --value $(APP)-backup.timer))

# Run by make status (STATUS_EXTRA). Older than 36 hours: a night was missed.
.PHONY: status-backup
status-backup:
	@latest="$(LATEST_BACKUP)"; \
	if [ -z "$$latest" ]; then $(SAY_FAIL) "No backup yet: make backup"; \
	elif [ -n "$$(find "$$latest" -mmin +2160)" ]; then $(SAY_FAIL) "Latest backup too old: $$latest -- journalctl -u $(APP)-backup"; \
	else $(SAY_OK) "Latest backup: $$latest ($$(du -h "$$latest" | cut -f1 | tr -d ' '))"; fi
