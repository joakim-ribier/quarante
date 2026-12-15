---
title: Développement
nav_order: 9
---

# Développement

## Prérequis

- Go 1.27.5
- Node 26 (ou 24.15+, 22.22.2+)
- golangci-lint 2.16, pour `make lint` (`make install-lint` l'installe)
- make, et rsync pour déployer
- Docker, pour l'image seulement
- Ruby et Jekyll, pour ce site seulement (`make docs`)

## Lancer

```sh
make ui-install            # une fois : les dépendances de la page
make dev                   # l'API et la page : http://localhost:5175 (admin : dev)
make link                  # le lien secret, pour ouvrir son calendrier
```

`NOW=2027-03-05T10:00:00+04:00 make dev` fait croire au serveur qu'on est ce jour-là : pour
voir une case prête, un compte à rebours ou la dernière case sans attendre.

## L'architecture

```
server/
  cmd/quarante/        le binaire : relie tout, sans logique
  internal/handler/    HTTP seulement : lit la requête, appelle le service, répond
  internal/<domaine>/  les règles : calendar, gift, reminder, session…
  internal/store/      lit et écrit data/data.json, avec la version de son format
ui/src/
  pages/               les écrans : visitor/ (son calendrier), admin/
  components/          l'affichage, réutilisable ; decor/, les objets dessinés
  hooks/  lib/  api/   l'état partagé ; les fonctions pures ; les seuls appels au serveur
```

- **Pas de base de données** : un fichier JSON et ses photos. Un changement de format monte sa
  version (`currentVersion` dans `internal/store`) et convertit les anciens fichiers.
- **Les mails** sont écrits par le serveur, en français ou en anglais
  (`internal/reminder/templates/`) : il les envoie seul, sans page ouverte. Tout le reste est
  traduit par la page (`ui/src/locales/`).
- **Le carnet** : du CSS à lui, ses couleurs dans `ui/src/styles/base.css`. Les composants
  shadcn/ui (`components/ui/`) les reprennent.

## Tester

```sh
make test                  # Go (détecteur de courses), puis les types et Vitest
make lint                  # golangci-lint, puis Prettier
```

Avant un commit qui touche la page : `npm run clean:code` dans `ui/`.

## Les images de ce site

`make screenshots` refait toutes les images de ce site, et celle du README, depuis les
calendriers de démo versionnés dans `demo/fr/` et `demo/en/` : des prénoms inventés et des
photos d'Unsplash. Pour chacun, il démarre l'API et la page sur des ports libres, avec une copie
du dossier, à une date fixe où huit cases sont ouvertes et la neuvième prête. Elle y fait
d'abord ses souvenirs des cases 2 à 4, comme elle les ferait. Puis il photographie chaque écran
dans la langue réglée pour elle dans ces données, et les range dans
`docs/assets/images/<langue>/` ; le calendrier en anglais va aussi dans `readme/`.

{: .note }
> Jamais `data/` : ses photos et ses prénoms sont vrais. Tout ce qui sert à faire ces images est
> versionné (`demo/`, `ui/scripts/screenshots.mjs`), pour les refaire à l'identique.
> `ONLY=calendar,keepsake` n'en refait que certaines ; `DEMO=<dossier>`, depuis un autre
> calendrier.
