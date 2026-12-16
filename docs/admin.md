---
title: L'admin
nav_order: 3
---

# L'admin

Tout se prépare depuis `/admin`, protégé par le mot de passe de `.env`. Elle n'y a pas accès :
son lien secret ne mène qu'à son calendrier.

<div class="shot-narrow" markdown="1">
![La connexion à l'admin : le titre, « Ici, on prépare les surprises. » et le mot de passe sur un post-it, entre une bobine de ruban, un crayon et des ciseaux]({{ '/assets/images/fr/admin-login.png' | relative_url }})
</div>

## Le lien secret

En haut de chaque page : **Copier le lien**, à lui envoyer par SMS ; **Voir le calendrier**,
tel qu'elle le voit ; **Changer le lien**, si l'ancien a circulé. Le nouveau remplace l'ancien,
et ses téléphones déjà connectés sont déconnectés.

## Les cases

Les 40 cases en grille ou en liste, filtrées (toutes, à venir, ouvertes). La couleur d'une case
dit où elle en est : pas activée, activée, prête, ouverte, ou en retard. Pour déplacer un
cadeau, glisse sa case sur une autre : les deux s'échangent, les dates restent.

Pour **intercaler une case**, par exemple un cadeau le 15 entre ceux du 12 et du 16, choisis
« Intercaler » puis la case du 16. Une fenêtre liste les cases qui vont bouger. Chacune avance
d'une case jusqu'à la prochaine case vide, avec sa date, son heure et son activation. La case
choisie reste vide, sans date : à toi de lui en donner une. C'est impossible avant une case
déjà ouverte, ou sans case vide après. Pendant que le serveur travaille, une barre le montre.

À l'inverse, pour **enlever une case** vide de trop, choisis « Enlever » puis cette case. Les
cases suivantes reculent d'une case jusqu'à la prochaine case vide, avec leur date, leur heure et
leur activation. La date de la case enlevée disparaît, et la dernière case qui recule reste vide.
C'est impossible pour une case qui contient un cadeau (vide-la d'abord), sans cadeau juste après,
ou si une case qui devrait reculer est déjà ouverte.

![La liste des cases : huit ouvertes, la neuvième prête, la dixième vide]({{ '/assets/images/fr/admin-cases.png' | relative_url }})

## Une case

- **Le cadeau** : son titre, ton mot, son type (à offrir en main propre, bon à valoir, à venir,
  ou un autre, à écrire), sa date et, si besoin, son heure à elle.
- **La photo**, à cadrer ; ou, faute de photo, un dessin du catalogue (bouquet, chocolats,
  petit-déj au lit…).
- **L'ouverture** : activer la case quand le cadeau est prêt. Il lui faut un titre et une date ;
  avant sa date et son heure, elle reste fermée, avec un compte à rebours.
- **Sa réponse** et **son souvenir**, une fois faits. **Ses mails** : renvoyer le rappel ou son
  souvenir.
- **Déplacer le cadeau** vers une autre case, **intercaler une case** à sa place, ou **vider la
  case**. Une case vide peut être **enlevée**.

![La case 9 dans l'admin : le lien secret, puis le cadeau, son titre, son mot et son type]({{ '/assets/images/fr/admin-case.png' | relative_url }})

## L'aperçu

**Aperçu** montre la case comme elle la verra, sur un téléphone : l'enveloppe, le cadeau, son
souvenir. Rien n'est ouvert ni envoyé. **Rejouer** recommence l'ouverture.

<div class="shot-narrow" markdown="1">
![L'aperçu de la case 9 : l'enveloppe fermée, sous la barre Aperçu, Rejouer, Image souvenir, Modifier]({{ '/assets/images/fr/admin-preview.png' | relative_url }})
</div>

## Les réglages {#settings}

Six onglets :

| Onglet | Ce qu'on y règle |
| --- | --- |
| **Elle** | son prénom, son anniversaire, sa langue (celle de ses mails et de ses souvenirs), son adresse mail |
| **De ta part** | ton nom, la signature, les initiales du cachet de cire |
| **Calendrier** | le sous-titre, le mot manuscrit au-dessus des cases, l'heure d'ouverture commune des cases, la couleur d'accent, le fond : papier pointillé ou pêle-mêle de souvenirs |
| **Mails** | le nom de l'expéditeur, et deux mails d'essai envoyés à ton adresse |
| **Pêle-mêle** | les photos souvenirs : les ajouter, les cadrer, leur donner un titre et une date |
| **Originaux** | les photos telles que prises, en pleine qualité, pour un album à la fin ; tout télécharger en zip |

Son prénom, le sous-titre, le mot manuscrit et la signature ne sont pas obligatoires. Tant qu'un
de ces textes est vide, son calendrier montre sa place entre crochets (« [SOUS-TITRE] »), et une
note sous le champ le rappelle. De même, tant que son anniversaire n'est pas choisi, c'est le
1er janvier 1970.

![L'onglet « Elle » : son prénom, son anniversaire, sa langue et son adresse mail]({{ '/assets/images/fr/admin-settings-elle.png' | relative_url }})

Dans **Pêle-mêle**, une ligne compte les miniatures : le serveur en fait une, plus légère, de
chaque photo montrée en petit (le pêle-mêle, le tas sur la table), dans `cache/thumbs/`. En
rouge, il en manque : ces photos lui arrivent en entier, plus lentes ; les logs du serveur disent
pourquoi. Les photos en grand et les originaux restent entiers.

Une photo sans titre qu'elle a légendée dans un souvenir montre sa légende, suivie de « ? » :
ouverte, « Sa légende » la met en titre, à enregistrer ou corriger. Rien n'est repris sans toi.

![L'onglet « Pêle-mêle » : les photos souvenirs, leur titre et leur date]({{ '/assets/images/fr/admin-settings-souvenirs.png' | relative_url }})

{: .note }
> Le lieu où une photo a été prise est trouvé tout seul, à l'ajout, si la liste des villes est
> installée (`make places`, une fois par machine). Sans elle, tout marche, les photos n'ont
> simplement pas de ville.
