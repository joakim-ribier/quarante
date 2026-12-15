---
title: Sauvegardes
nav_order: 7
---

# Sauvegardes

Tout ce qui ne se refait pas est dans `data/` : `data.json` (les cases, ses réponses, les
réglages), `photos/`, et `originals/`, les photos telles que prises. Le reste (`cache/`, la
liste des villes et les miniatures des photos) se télécharge ou se refait tout seul.

## Chaque nuit

Sur le serveur, `quarante-backup.timer` archive `data/` entier chaque nuit à 4 h dans
`backups/`, et garde les 2 dernières archives. Une ancienne n'est supprimée qu'une fois la
nouvelle finie et relue.

## À la main

```sh
make backup                # data/ entier dans une archive datée de backups/, maintenant
make restore               # remet la dernière archive (ou ARCHIVE=backups/…)
make fetch-backups         # depuis ta machine : copie les sauvegardes du serveur ici
```

`make restore` arrête le service, met les données actuelles de côté dans
`data.before-<date>`, puis le redémarre.

{: .note }
> `make fetch-backups` est la seule copie qui survit à une panne du serveur : à lancer de temps
> en temps depuis ta machine.

## Avec Docker

Les données sont dans le volume `quarante`. `make backup` et la sauvegarde de la nuit ne
servent que sur le serveur Debian : avec Docker, sauvegarde le volume comme tout volume Docker.
