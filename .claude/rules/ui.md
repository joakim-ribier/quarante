---
paths:
  - "ui/src/**"
---

# Interface

## The same style everywhere

- Before creating a button, a dialog, a field or a card: look for the existing one and reuse it. A variant is added to the existing component, never a copy next to it.
- Colors, text sizes, spacings, radii and shadows are defined in one place (CSS variables or the Tailwind theme), and used by name. Never a hard-coded value in a component.
- A style used in two places is shared: a component, or a common class.
- The same action has the same icon, word, color and place everywhere.

## Actions

- **Tooltip** on each action: what it does, or why it is disabled. The same component everywhere, shown on keyboard focus too. A phone shows none: nothing essential is written only there, and a button without text has an `aria-label`.
- **Visible feedback** on each action: the button is blocked and shows the wait while sending, then the success or the error appears, always in the same way. If the result already shows on screen (a ticked box, an added line), that is enough. After an error, the input is kept.
- **Waiting**, by how long it lasts:
  - under 300 ms: nothing, an indicator would only flicker;
  - beyond: an indicator where it happens, the rest of the screen stays usable;
  - over 10 seconds: the real progress ("12 of 40", or the current step), never a made-up percentage. One can leave the screen and find the progress again on coming back.
- **Confirmation** before any destructive action: a dialog of the app, never `window.confirm`. It names what will be lost, its button says the action ("Delete the gift", not "OK"), and Escape cancels. No confirmation for what is easily undone.

## Screens

- Each screen that loads data has three states besides the normal one: loading, empty (with what to do next), error (with a button to try again).
- Each screen works on a phone (375 px wide) as on a computer: no horizontal scrolling, buttons large enough for a finger. Show both sizes when asking for the screen's approval.
- Accessible: real `<button>`, `<a>` and `<label>`, everything by keyboard with a visible focus, a readable contrast, never color alone to say something.
