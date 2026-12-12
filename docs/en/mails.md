---
title: The mails
nav_order: 4
permalink: /en/mails.html
lang: en
nav_exclude: true
---

# The mails

The server writes and sends the mails itself, in her language (Settings › Her), with no page
open.

## The reminder

When an activated box opens, a mail tells her: its number and a button to open it, nothing of
the gift. One per box; if it fails, the server tries again 10 minutes later.

## Her keepsake

Once her keepsake picture is made, it reaches her by mail: in the mail, and attached, to keep.

## Setting them up

1. On the server, `.env`: the SMTP server (`QUARANTE_SMTP_*`, see
   [Configuration]({{ '/en/configuration.html' | relative_url }})). Without it, no mail is sent.
2. Settings › Her: **her mail address**. Empty: no reminder.
3. Settings › Mails: **the sender's name**, what she sees in her inbox. No first name, or Gmail
   would see an impersonation; and seldom changed, a steady sender keeps out of the spam.

![The "Mails" tab: the sender's name, the test address and the two test buttons]({{ '/assets/images/en/admin-settings-mails.png' | relative_url }})

## Trying them

Settings › Mails, **Test address**: box 1's reminder and keepsake reach you as she would get
them, with "[Test]" in the subject. Nothing is saved.

In development (`make dev`), no mail is sent: the server writes them to its log.
