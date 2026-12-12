# mk/update.mk -- make mk-update: the shared Makefile brought up to date from the INSTALL
# repository's local clone, and what changed in its templates merged into the project's
# files (its bootstrap.sh says how). Copied from there by this very target: change it there.
#
# Optional: INSTALL_DIR := ../install   where INSTALL is cloned (default: beside the project)

INSTALL_DIR := $(call default,INSTALL_DIR,../install)

##@ Cleanup

.PHONY: mk-update
mk-update: ## bring mk/ up to date from INSTALL (INSTALL_DIR=../install) and merge its templates' changes; then git diff
	@test -f $(INSTALL_DIR)/bootstrap.sh || $(call fail,No INSTALL in $(INSTALL_DIR): INSTALL_DIR=…)
	@$(INSTALL_DIR)/bootstrap.sh $(APP)
