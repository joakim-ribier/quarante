# mk/aliases.sh -- the <app>-* shortcuts every project has on the server, from any folder.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
# For bash: loaded at every login by the project's deploy/aliases.sh, which gives its name
# and its folder, then adds its own shortcuts:
#
#   . "$dir/mk/aliases.sh" quarante "$dir"
#   shortcut link link "the secret link to send"    quarante-link: make link
#
# Several projects may share the server: each has its own shortcuts, and its own
# <APP>_SHORTCUTS, the lines <app>-help shows.

_shortcut_app=$1
_shortcut_dir=$2
_shortcut_list=$(echo "$1" | tr 'a-z-' 'A-Z_')_SHORTCUTS
printf -v "$_shortcut_list" '%s' ''

# A line of <app>-help: the shortcut, what it does.
_shortcut_line() { printf -v "$_shortcut_list" '%s%-28s %s\n' "${!_shortcut_list}" "$1" "$2"; }

# shortcut <name> <make target> "what it does"
shortcut() {
  alias "$_shortcut_app-$1=make -C $(printf %q "$_shortcut_dir") --no-print-directory $2"
  _shortcut_line "$_shortcut_app-$1" "$3"
}

alias "$_shortcut_app=cd $(printf %q "$_shortcut_dir")"
_shortcut_line "$_shortcut_app" "go to $_shortcut_dir"
alias "$_shortcut_app-help=printf %s \"\$$_shortcut_list\""
_shortcut_line "$_shortcut_app-help" "this list"

shortcut restart restart "after a deploy: restart and check"
shortcut stop    stop    "stop everything until $_shortcut_app-start"
shortcut start   start   "start everything again after $_shortcut_app-stop"
shortcut disable disable "stop everything and keep it from starting again, even at boot"
shortcut enable  enable  "start everything again after $_shortcut_app-disable, and at boot"
shortcut install install "after a deploy that changes deploy/ (services, nginx, ports): install everything again"
shortcut status  status  "the services' state"
shortcut logs    logs    "the logs, live (Ctrl+C)"
shortcut check   check   "check from outside that the page and the API answer"
if grep -q '^include.*mk/data\.mk' "$_shortcut_dir/Makefile" 2>/dev/null; then
  shortcut backup backup "save the data now (backups/)"
fi
