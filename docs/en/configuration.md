---
title: Configuration
nav_order: 6
permalink: /en/configuration.html
lang: en
nav_exclude: true
---

# Configuration

Two places: each machine's `.env` file, for what the server must know as it starts, and the
[admin's settings]({{ '/en/admin.html#settings' | relative_url }}), for everything else.

## `.env`

`make init` writes it from `.env.example`, setting by setting (Enter keeps the value, `-`
empties it). It is never versioned nor sent by `make deploy`: each machine has its own
(mode 600).

| Setting | Where | What |
| --- | --- | --- |
| `QUARANTE_ADMIN_PASSWORD` | server | `/admin`'s password: 12 characters at least (letters, digits, `-` and `_`); `make install` replaces it by its hash |
| `QUARANTE_DOMAIN` | server | its name on the Internet; the secret link is built on it |
| `QUARANTE_SMTP_HOST`, `_PORT`, `_USER`, `_PASSWORD` | server | the mails' SMTP server (empty: no mail); port 587 (STARTTLS) by default, 465 for TLS |
| `QUARANTE_SMTP_FROM`, `_REPLY_TO` | server | the sender's address (default: the login), and where her replies go (default: the sender) |
| `QUARANTE_DEPLOY_HOST` | your machine | the server's SSH alias for `make deploy`; `make deploy HOST=…` for another one |

{: .note }
> The password: long, never used elsewhere, with no space, `#`, quote, `\` nor `$`:
> systemd reads this file too. To change it, type it again in `make init`, then
> `quarante-restart`.

## With Docker

The same settings, as environment variables (`-e`), except `QUARANTE_DOMAIN` and
`QUARANTE_DEPLOY_HOST`: the public address is given whole, in `QUARANTE_PUBLIC_URL`.

## The time

Dates are always the server's, read in the `Indian/Reunion` time zone: a box dated 2 March at
0:00 opens on 2 March at midnight, Réunion time. The common opening time is set in Settings ›
Calendar, and each box can have its own.
