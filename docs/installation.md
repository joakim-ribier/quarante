---
title: Installation
nav_order: 5
---

# Installation

Deux façons : [avec Docker](#avec-docker), sur toute machine qui l'a, ou
[sur un serveur Debian](#sur-un-serveur-debian), depuis le dépôt, derrière nginx. Dans les deux
cas, il faut un nom de domaine et HTTPS : sans eux, le navigateur ne garde pas les sessions.

## Avec Docker

```sh
docker run -d --name quarante --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v quarante:/data \
  -e QUARANTE_ADMIN_PASSWORD=… \
  -e QUARANTE_PUBLIC_URL=https://quarante.example.org \
  ghcr.io/joakim-ribier/quarante:latest
```

La page et l'API sont sur le port 8080, les données dans `/data` (le volume `quarante`).
`latest` est le dernier commit de `main` ; pour une version publiée, son tag : `:vX.Y.Z`.

**HTTPS** est à ta charge, avec le proxy de ton choix : il transmet `Host` tel quel,
`X-Forwarded-Proto`, et l'adresse du visiteur dans `X-Real-IP` (les tentatives de connexion
sont limitées par adresse).

**Changer de version** : la même commande, une fois l'ancien conteneur retiré ; les données
restent dans le volume.

```sh
docker pull ghcr.io/joakim-ribier/quarante:vX.Y.Z
docker rm -f quarante      # le conteneur seulement, pas le volume
```

**Les villes**, en option, pour nommer le lieu des photos : décompresser la
[liste de GeoNames](https://download.geonames.org/export/dump/cities1000.zip), puis
`docker cp cities1000.txt quarante:/data/ && docker restart quarante`.

## Sur un serveur Debian

Sur Internet, derrière nginx, en HTTPS (Let's Encrypt). Rien n'est compilé sur le serveur : ta
machine compile, le serveur exécute.

### Le serveur

quarante s'installe sur une machine déjà en place, à côté des autres sites de son nginx : ses
blocs sont nommés, jamais `default_server`, et son port (7090) et ses zones nginx sont à lui. Il
lui faut :

- Debian, un compte avec `sudo`, un accès SSH par clé ;
- les ports **22, 80 et 443** ouverts (le pare-feu de la machine et celui de l'hébergeur) ;
- le nom de domaine (`quarante.example.org`) pointé dessus avant `make install` (chez
  Cloudflare : « DNS only », sans le proxy).

### La première fois

```sh
# Ta machine
make init                  # QUARANTE_DEPLOY_HOST = l'alias SSH du serveur ; le reste vide
make deploy                # compile pour le processeur du serveur, envoie tout dans ~/quarante

# Le serveur
cd ~/quarante
make init                  # le mot de passe admin (masqué) et QUARANTE_DOMAIN
make install               # certificat, service, sauvegardes, nginx, vérifications
make places                # une fois : la liste des villes ; puis quarante-restart
quarante-link              # le lien secret à lui envoyer
```

`make install` installe ce qu'il faut (nginx, certbot, acl), le service, la sauvegarde de la
nuit, le site et son certificat, puis vérifie la page et l'API depuis l'extérieur. L'admin est
alors sur `https://<domaine>/admin`.

### Les fois suivantes

```sh
make deploy                # ta machine : compile, envoie
quarante-restart           # le serveur : redémarre le service
```

Si `deploy/` a changé (service, nginx) ou le port : `quarante-install` à la place, sans risque à
relancer. `quarante-help` liste les raccourcis du serveur.

### Ce qui tourne

| Quoi | Ce qu'il fait |
| --- | --- |
| `quarante.service` | l'API, toujours en marche, sur `127.0.0.1:7090` (le serveur seul) ; elle n'écrit que dans `data/`, et les miniatures des photos dans `cache/` |
| `quarante-backup.timer` | une sauvegarde complète de `data/` chaque nuit à 4 h dans `backups/`, les 2 dernières gardées |
| nginx | la page, `/api/` passé à l'API ; HTTPS seulement, en-têtes de sécurité, 10 tentatives de connexion par minute et par adresse ; son journal tait le jeton du lien secret |
