---
title: Backups
nav_order: 7
permalink: /en/backups.html
lang: en
nav_exclude: true
---

# Backups

Everything that cannot be made again is in `data/`: `data.json` (the boxes, her answers, the
settings), `photos/`, and `originals/`, the photos as taken. The rest (`cache/`, the list of
towns and the photos' thumbnails) is downloaded again, or made again on its own.

## Every night

On the server, `quarante-backup.timer` archives all of `data/` every night at 4:00 into
`backups/`, and keeps the latest 2 archives. An old one is deleted only once the new one is
finished and read back.

## By hand

```sh
make backup                # all of data/ in a dated archive in backups/, now
make restore               # puts the latest archive back (or ARCHIVE=backups/…)
make fetch-backups         # from your machine: copies the server's backups here
```

`make restore` stops the service, sets the current data aside in `data.before-<date>`, then
starts it again.

{: .note }
> `make fetch-backups` is the only copy that survives the server's failure: run it now and then
> from your machine.

## With Docker

The data is in the `quarante` volume. `make backup` and the nightly backup only work on the
Debian server: with Docker, back up the volume as any Docker volume.
