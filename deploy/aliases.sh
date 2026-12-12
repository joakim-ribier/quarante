# quarante's shortcuts on the server, from any folder. It lands in dist/deploy/ with every
# make deploy, and make install adds the line that loads it to ~/.bashrc, once: a new
# shell has the new ones (or: . ~/.bashrc).

# The deployment folder, two levels above this file, wherever it is.
QUARANTE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Those of every project: quarante-restart, -status, -logs, -help…
. "$QUARANTE_DIR/mk/aliases.sh" quarante "$QUARANTE_DIR"

# quarante's own here, shown by quarante-help: shortcut <name> <make target> "what it does".
shortcut link link "the secret link to send"
