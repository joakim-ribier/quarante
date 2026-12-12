#!/usr/bin/env bash
# Puts an archive of mk/backup.sh back in a data folder. What is there is set aside beside
# it (data.before-<date>), never deleted, and left in place if the archive is not good.
# Run by make restore, the app stopped. Copied from the INSTALL repository by make mk-update.
#
#   mk/restore.sh ARCHIVE DATA_DIR
set -euo pipefail

usage="usage: restore.sh ARCHIVE DATA_DIR"
archive=${1:?$usage} data=${2:?$usage}
stamp=$(date +%Y%m%d-%H%M%S)

umask 077
new="$data.new-$stamp"
trap 'rm -rf "$new"' EXIT
mkdir -p "$new"
tar -xzf "$archive" -C "$new"
[[ -n $(find "$new" -type f | head -1) ]] || { echo "Empty archive: $archive" >&2; exit 1; }

if [[ -d $data ]]; then
  mv "$data" "$data.before-$stamp"
  echo "    the data that was there: $data.before-$stamp (to remove by hand)"
fi
mv "$new" "$data"
echo "    $data restored from $archive"
