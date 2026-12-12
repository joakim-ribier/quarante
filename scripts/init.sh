#!/usr/bin/env bash
# Writes .env, setting by setting (those of .env.example): each one asked with its
# current value shown -- .env's if set, else its default -- Enter keeps it, "-" empties it.
# A setting left at its default stays commented, as in .env.example; the others are written.
# Copied from the INSTALL repository by make mk-update: change it there, not here.
#
# Run by make init, which passes the project's:
#   INIT_SECRETS     settings typed masked and never shown, e.g. "X_PASSWORD X_SMTP_PASSWORD"
#   INIT_MIN_SECRET  a secret's shortest length (0: any)
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=.env
EXAMPLE=.env.example
SECRETS=" ${INIT_SECRETS:-} "
MIN_SECRET=${INIT_MIN_SECRET:-0}

[[ -f $EXAMPLE ]] || { echo ">>> No $EXAMPLE: nothing to ask." >&2; exit 2; }

current() { # the value of $1 in .env (uncommented), if any
  [[ -f $ENV_FILE ]] && sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 || true
}
mask() { [[ -z $1 ]] && echo "none" || echo "${#1} characters"; }

umask 077
tmp=$(mktemp "$ENV_FILE.XXXXXX")
trap 'rm -f "$tmp"' EXIT
changed=0
echo "Each setting with its current value in brackets: Enter keeps it, '-' empties it."
while IFS= read -r line <&4; do
  # A setting: "KEY=value" or "# KEY=default  # comment".
  if [[ $line =~ ^(#\ )?([A-Z][A-Z0-9_]*)=([^#[:space:]]*) ]]; then
    key=${BASH_REMATCH[2]} def=${BASH_REMATCH[3]} cur=$(current "${BASH_REMATCH[2]}")
    shown=${cur:-$def}
    if [[ $SECRETS == *" $key "* ]]; then
      # A secret: MIN_SECRET characters at least, or none ("-").
      while :; do
        read -rsp "$key [$(mask "$shown")]: " v; echo
        v="${v//[[:space:]]/}"
        [[ -z $v || $v == "-" || ${#v} -ge $MIN_SECRET ]] && break
        echo "  ${#v} characters: at least $MIN_SECRET (or '-' for none)."
      done
    else
      read -rp "$key [$shown]: " v
    fi
    v="${v//[[:space:]]/}"
    v=${v:-$shown}
    [[ $v == "-" ]] && v="" # "-": the setting emptied, back to its default
    [[ $v != "$shown" ]] && changed=1
    if [[ -n $v && ( $v != "$def" || $SECRETS == *" $key "* ) ]]; then
      echo "$key=$v" >> "$tmp"
    else
      echo "# $key=$def" >> "$tmp" # the default: left commented
    fi
  else
    echo "$line" >> "$tmp"
  fi
done 4< "$EXAMPLE"

if [[ $changed == 0 && -f $ENV_FILE ]]; then
  echo ">>> Nothing changed, $ENV_FILE left as it is."
  exit 0
fi
mv "$tmp" "$ENV_FILE"
trap - EXIT
chmod 600 "$ENV_FILE"
echo ">>> $ENV_FILE written (mode 600)."
