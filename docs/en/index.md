---
title: Home
layout: home
nav_order: 1
permalink: /en/
lang: en
nav_exclude: true
---

<h1 class="home-title">{% include title.html %}</h1>

A birthday calendar of **40 gift boxes**, for a single person. She opens it through a secret
link, with no password, and discovers each gift on its day. You fill the boxes from
`/admin`, set their dates and activate them: a box opens only once both are done.

![The calendar over its collage of polaroids: eight boxes opened, the ninth ready, the next ones still locked]({{ '/assets/images/en/calendar.png' | relative_url }})

A paper notebook rather than an app: handwriting, stamps, tape, a wax seal, and a tear-off
calendar page to open the day's box.

<div class="cards">
  <a class="card" href="{{ '/en/calendar.html' | relative_url }}"><strong>Her calendar</strong>What she sees, from the envelope to her keepsake.</a>
  <a class="card" href="{{ '/en/admin.html' | relative_url }}"><strong>The admin</strong>Filling the boxes, dating them, activating them.</a>
  <a class="card" href="{{ '/en/mails.html' | relative_url }}"><strong>The mails</strong>The day's reminder, her keepsake.</a>
  <a class="card" href="{{ '/en/installation.html' | relative_url }}"><strong>Installation</strong>With Docker, or on a Debian server.</a>
</div>

## What it does

- **She** opens each box on its day: an envelope to unseal, the gift on a polaroid, and your
  note.
- She answers it with a heart, a few words and photos, and makes a **keepsake picture** of it.
- A **mail** tells her when a box is ready, without a word about the gift.
- On a computer, your **memories** lie around the calendar as a collage; on any screen, a
  button opens them as a pile, to go through. Another one opens **her keepsakes** already made
  the same way.
- On a computer, she can **throw the pile** onto the page: the photos spread on the table, to
  take, push, look at big.
- In **French and in English**, on a phone as on a computer, by day as by night.

![The calendar on a phone, by day and by night]({{ '/assets/images/en/calendar-phone.png' | relative_url }})

## Under the hood

A Go API and a React page. All the data fits in one JSON file and its photos, no database: a
backup is a plain archive. It runs on a small Debian server behind nginx, or in a Docker image.

The code is on [GitHub](https://github.com/joakim-ribier/quarante), under the MIT license.
