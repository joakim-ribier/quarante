#!/usr/bin/env bash
# Saves a data folder whole, as a dated archive, and keeps only the latest ones. Run by make
# backup; on the server, every night. An older archive goes only once the new one is
# complete and read back. Copied from the INSTALL repository by make mk-update.
#
#   mk/backup.sh APP DATA_DIR BACKUP_DIR KEEP
set -euo pipefail

usage="usage: backup.sh APP DATA_DIR BACKUP_DIR KEEP"
app=${1:?$usage} data=${2:?$usage} out=${3:?$usage} keep=${4:?$usage}
[[ $keep =~ ^[1-9][0-9]*$ ]] || { echo "KEEP: 1 at least, not $keep" >&2; exit 2; }

# Nothing to save: a lost disk, a wrong folder. An empty archive would push a good one out.
[[ -n $(find "$data" -type f 2>/dev/null | head -1) ]] || { echo "No data in $data" >&2; exit 1; }

umask 077 # the data holds secrets
mkdir -p "$out"
archive="$out/$app-$(date +%Y%m%d-%H%M%S).tar.gz"
trap 'rm -f "$archive.part"' EXIT

# The files at the top first (data.json), then the folders: what a file names (a photo) was
# written before it, so the archive never names one it lacks.
code=0
(cd "$data" && { find . -mindepth 1 -maxdepth 1 ! -type d -print0; find . -mindepth 1 -maxdepth 1 -type d -print0; }) |
  tar -C "$data" --null -czf "$archive.part" -T - || code=$?
# GNU tar's 1: a file changed while read, the app running; the archive is complete.
if [[ $code != 0 ]]; then
  [[ $code == 1 ]] && tar --version | grep -q 'GNU tar' || exit "$code"
fi
tar -tzf "$archive.part" > /dev/null
mv "$archive.part" "$archive"
echo "    $archive ($(du -h "$archive" | cut -f1 | tr -d ' '))"

# The names are dates: the last ones in order are the latest.
find "$out" -maxdepth 1 -name "$app-[0-9]*.tar.gz" | sort -r | tail -n +"$((keep + 1))" |
  while IFS= read -r old; do rm -f "$old"; done
