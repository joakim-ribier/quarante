---
title: Accueil
layout: home
nav_order: 1
---

<h1 class="home-title">{% include title.html %}</h1>

Un calendrier d'anniversaire de **40 cases cadeaux**, pour une seule personne. Elle l'ouvre
par un lien secret, sans mot de passe, et découvre chaque cadeau le jour venu. Tu
remplis les cases depuis `/admin`, leur donnes une date et les actives : une case
ne s'ouvre qu'une fois les deux faites.

![Le calendrier sur son pêle-mêle de polaroïds : huit cases ouvertes, la neuvième prête, les suivantes encore fermées]({{ '/assets/images/fr/calendar.png' | relative_url }})

Un carnet de papier plutôt qu'une appli : écriture à la main, tampons, scotch, cachet de cire,
et une feuille de calendrier à arracher pour ouvrir la case du jour.

<div class="cards">
  <a class="card" href="{{ '/calendar.html' | relative_url }}"><strong>Son calendrier</strong>Ce qu'elle voit, de l'enveloppe à son souvenir.</a>
  <a class="card" href="{{ '/admin.html' | relative_url }}"><strong>L'admin</strong>Remplir les cases, les dater, les activer.</a>
  <a class="card" href="{{ '/mails.html' | relative_url }}"><strong>Les mails</strong>Le rappel du jour, son souvenir.</a>
  <a class="card" href="{{ '/installation.html' | relative_url }}"><strong>Installation</strong>Avec Docker, ou sur un serveur Debian.</a>
</div>

## Ce qu'on peut y faire

- **Elle** ouvre chaque case le jour venu : une enveloppe à décacheter, le cadeau en polaroïd,
  et ton mot.
- Elle y répond d'un cœur, de quelques mots et de photos, et en fait une **image souvenir**.
- Un **mail** la prévient quand une case est prête, sans un mot sur le cadeau.
- Sur ordinateur, tes **photos souvenirs** entourent le calendrier en pêle-mêle ; sur tout
  écran, un bouton les ouvre en pile, à feuilleter. Un autre ouvre de même **ses souvenirs** déjà
  faits.
- Sur ordinateur, elle peut **lancer le tas** sur la page : les photos s'éparpillent sur la
  table, à prendre, pousser, regarder en grand.
- En **français et en anglais**, sur téléphone comme sur ordinateur, de jour comme de nuit.

![Le calendrier sur téléphone, de jour et de nuit]({{ '/assets/images/fr/calendar-phone.png' | relative_url }})

## Sous le capot

Une API en Go et une page en React. Toutes les données tiennent dans un seul fichier JSON et
ses photos, sans base de données : une sauvegarde est une simple archive. Elle tourne sur un
petit serveur Debian derrière nginx, ou dans une image Docker.

Le code est sur [GitHub](https://github.com/joakim-ribier/quarante), sous licence MIT.
