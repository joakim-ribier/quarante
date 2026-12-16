---
title: The admin
nav_order: 3
permalink: /en/admin.html
lang: en
nav_exclude: true
---

# The admin

Everything is prepared from `/admin`, behind `.env`'s password. She has no access to it: her
secret link leads to her calendar only.

<div class="shot-narrow" markdown="1">
![The admin's login: the title, "Where the surprises are made." and the password on a post-it, among a ribbon spool, a pencil and scissors]({{ '/assets/images/en/admin-login.png' | relative_url }})
</div>

## The secret link

At the top of every page: **Copy the link**, to send her by text; **See the calendar**, as she
sees it; **Change the link**, if the old one got around. The new one replaces the old, and her
phones already in are logged out.

## The boxes

The 40 boxes as a grid or a list, filtered (all, upcoming, opened). A box's colour tells where
it stands: not activated, activated, ready, opened, or late. To move a gift, drag its box onto
another: the two swap, the dates stay.

To **insert a box**, say a gift on the 15th between those of the 12th and the 16th, pick
"Insert", then the box of the 16th. A window lists the boxes that will move. Each one moves on
by one box, up to the next empty box, with its date, time and activation. The box picked is
left empty, with no date: give it one. It cannot be done before a box already opened, nor with
no empty box after. While the server works, a bar shows it.

The other way round, to **remove a box** left empty, pick "Remove", then that box. The next boxes
move one box back, up to the next empty box, with their date, time and activation. The removed
box's date goes, and the last box to move back is left empty. It cannot be done for a box that
holds a gift (empty it first), with no gift right after, nor if a box that would move back is
already opened.

![The boxes: eight opened, the ninth ready, the tenth empty]({{ '/assets/images/en/admin-cases.png' | relative_url }})

## A box

- **The gift**: its title, your note, its kind (to give by hand, a voucher, coming soon, or
  another, written in), its date and, if need be, a time of its own.
- **The photo**, to frame; or, with no photo, a drawing from the catalogue (flowers,
  chocolates, breakfast in bed…).
- **The opening**: activate the box once the gift is ready. It needs a title and a date; before
  its date and time, it stays locked, with a countdown.
- **Her answer** and **her keepsake**, once made. **Her mails**: send the reminder or her
  keepsake again.
- **Move the gift** to another box, **insert a box** in its place, or **empty the box**. An empty
  box can be **removed**.

![Box 9 in the admin: the secret link, then the gift, its title, its note and its kind]({{ '/assets/images/en/admin-case.png' | relative_url }})

## The preview

**Preview** shows the box as she will see it, on a phone: the envelope, the gift, her keepsake.
Nothing is opened nor sent. **Replay** starts the opening again.

<div class="shot-narrow" markdown="1">
![Box 9's preview: the sealed envelope, under the bar Preview, Replay, Keepsake picture, Edit]({{ '/assets/images/en/admin-preview.png' | relative_url }})
</div>

## The settings {#settings}

Six tabs:

| Tab | What is set there |
| --- | --- |
| **Her** | her name, her birthday, her language (her mails' and her keepsakes'), her mail address |
| **From you** | your name, the signature, the wax seal's initials |
| **Calendar** | the subtitle, the handwritten note above the boxes, the boxes' common opening time, the accent colour, the background: dotted paper or collage of memories |
| **Mails** | the sender's name, and two test mails sent to your address |
| **Collage** | the memories: add them, frame them, give them a title and a date |
| **Originals** | the photos as taken, in full quality, for an album at the end; all downloaded as a zip |

Her name, the subtitle, the handwritten line and the signature are not required. While one of
them is empty, her calendar shows its place in brackets ("[SUBTITLE]"), and a note under the field
says so. Likewise, until her birthday is chosen, it is 1 January 1970.

![The "Her" tab: her name, her birthday, her language and her mail address]({{ '/assets/images/en/admin-settings-elle.png' | relative_url }})

In **Collage**, a line counts the thumbnails: the server makes a lighter one of each photo shown
small (the collage, the pile on the table), in `cache/thumbs/`. In red, some are missing: those
photos reach her whole, slower; the server's logs say why. The photos shown big and the originals
stay whole.

An untitled photo she captioned in a keepsake shows her caption, followed by "?": opened, "Her
caption" makes it its title, to save or correct. Nothing is taken without you.

![The "Collage" tab: the memories, their title and their date]({{ '/assets/images/en/admin-settings-souvenirs.png' | relative_url }})

{: .note }
> Where a photo was taken is found on its own, as it is added, if the list of towns is
> installed (`make places`, once per machine). Without it everything works; photos simply have
> no town.
