---
title: Makefile
nav_order: 8
---

# Makefile

`make` seul liste toutes les commandes, par usage. Les plus courantes :

## Développer

| Commande | Ce qu'elle fait |
| --- | --- |
| `make ui-install` | les dépendances de la page, versions verrouillées (`npm ci`) |
| `make dev` | l'API et la page ensemble, sur `http://localhost:5175` (mot de passe admin : `dev`) ; `NOW=2027-01-17T10:00:00+04:00` pour essayer un autre jour |
| `make link` | le lien secret, pour ouvrir son calendrier |
| `make build` | les binaires (`build/bin/`) et la page (`ui/dist/`) |

## Vérifier

| Commande | Ce qu'elle fait |
| --- | --- |
| `make test` | tous les tests : Go (détecteur de courses), puis les types et les tests de la page |
| `make lint` | golangci-lint, puis le format de la page (Prettier) |
| `make audit` | les vulnérabilités connues : govulncheck, npm audit |
| `make test-docker` | l'image Docker construite, démarrée et vérifiée |

## Déployer, sur le serveur

| Commande | Où | Ce qu'elle fait |
| --- | --- | --- |
| `make init` | partout | écrit `.env`, réglage par réglage |
| `make deploy` | ta machine | compile pour le serveur et lui envoie tout ; puis là-bas `make restart` |
| `make install` | serveur | la première fois, et quand `deploy/` change : certificat, service, nginx, raccourcis |
| `make restart` | serveur | redémarre le service et vérifie |
| `make status`, `make logs` | serveur | l'état des services ; leurs journaux en direct |
| `make places` | serveur | la liste des villes, une fois par machine |

## Les données

| Commande | Ce qu'elle fait |
| --- | --- |
| `make backup`, `make restore` | voir [Sauvegardes]({{ '/backups.html' | relative_url }}) |
| `make fetch-backups` | depuis ta machine : copie les sauvegardes du serveur |

## La documentation

| Commande | Ce qu'elle fait |
| --- | --- |
| `make docs` | ce site en local, sur `http://localhost:4000`, rechargé à chaque changement |
| `make screenshots DEMO=<dossier>` | refait les images de ce site, depuis un calendrier aux données inventées |
