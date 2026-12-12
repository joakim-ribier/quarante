---
title: Les mails
nav_order: 4
---

# Les mails

Le serveur écrit et envoie les mails lui-même, dans sa langue (Réglages › Elle), sans qu'aucune
page soit ouverte.

## Le rappel

Quand une case activée s'ouvre, un mail le lui dit : son numéro et un bouton pour l'ouvrir,
rien du cadeau. Un seul par case ; s'il échoue, le serveur réessaie 10 minutes plus tard.

## Son souvenir

Une fois son image souvenir faite, elle lui arrive par mail : dans le mail, et en pièce jointe
pour la garder.

## Les régler

1. Sur le serveur, `.env` : le serveur SMTP (`QUARANTE_SMTP_*`, voir
   [Configuration]({{ '/configuration.html' | relative_url }})). Sans lui, aucun mail ne part.
2. Réglages › Elle : **son adresse mail**. Vide : pas de rappel.
3. Réglages › Mails : **le nom de l'expéditeur**, ce qu'elle voit dans sa boîte. Sans prénom,
   Gmail y verrait une usurpation ; et à changer rarement, un expéditeur stable évite les spams.

![L'onglet « Mails » : le nom de l'expéditeur, l'adresse d'essai et les deux boutons d'essai]({{ '/assets/images/fr/admin-settings-mails.png' | relative_url }})

## Les essayer

Réglages › Mails, **Adresse d'essai** : le rappel et le souvenir de la case 1 t'arrivent tels
qu'elle les recevrait, avec « [Essai] » dans l'objet. Rien n'est enregistré.

En développement (`make dev`), aucun mail ne part : le serveur les écrit dans son journal.
