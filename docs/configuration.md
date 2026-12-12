---
title: Configuration
nav_order: 6
---

# Configuration

Deux endroits : le fichier `.env` de chaque machine, pour ce que le serveur doit savoir au
démarrage, et les [réglages de l'admin]({{ '/admin.html#settings' | relative_url }}), pour
tout le reste.

## `.env`

`make init` l'écrit à partir de `.env.example`, réglage par réglage (Entrée garde la valeur,
`-` la vide). Il n'est jamais versionné ni envoyé par `make deploy` : chaque machine a le sien
(mode 600).

| Réglage | Où | Rôle |
| --- | --- | --- |
| `QUARANTE_ADMIN_PASSWORD` | serveur | le mot de passe de `/admin` : 12 caractères au moins (lettres, chiffres, `-` et `_`) ; `make install` le remplace par son empreinte |
| `QUARANTE_DOMAIN` | serveur | son nom sur Internet ; le lien secret est construit dessus |
| `QUARANTE_SMTP_HOST`, `_PORT`, `_USER`, `_PASSWORD` | serveur | le serveur SMTP des mails (vide : pas de mail) ; port 587 (STARTTLS) par défaut, 465 pour TLS |
| `QUARANTE_SMTP_FROM`, `_REPLY_TO` | serveur | l'adresse de l'expéditeur (par défaut : l'identifiant), et où vont ses réponses (par défaut : l'expéditeur) |
| `QUARANTE_DEPLOY_HOST` | ta machine | l'alias SSH du serveur pour `make deploy` ; `make deploy HOST=…` pour un autre |

{: .note }
> Le mot de passe : long, jamais utilisé ailleurs, sans espace, `#`, guillemet, `\` ni `$` :
> systemd lit aussi ce fichier. Pour le changer, le retaper dans `make init`, puis
> `quarante-restart`.

## Avec Docker

Les mêmes réglages, en variables d'environnement (`-e`), sauf `QUARANTE_DOMAIN` et
`QUARANTE_DEPLOY_HOST` : l'adresse publique se donne entière, dans `QUARANTE_PUBLIC_URL`.

## L'heure

Les dates sont toujours celles du serveur, lues dans le fuseau `Indian/Reunion` : une case
datée du 2 mars à 0 h s'ouvre le 2 mars à minuit, heure de la Réunion. L'heure d'ouverture
commune se règle dans Réglages › Calendrier, et chaque case peut avoir la sienne.
