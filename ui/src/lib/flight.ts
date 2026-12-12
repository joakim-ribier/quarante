// A polaroid's flight between its card in the grid and its place over the
// calendar: in, it leaves the card, grows and settles at its place; out, it
// goes back into the card. With no card to fly from or to, it rises in from
// a little lower, or sinks out.

/** How long a flight lasts, in ms. */
const FLIGHT_MS = 560;

type Way = "in" | "out";

/** Flies el, now at its place, from the card (in) or to it (out). None when
 *  she asks for less motion. */
export function fly(el: HTMLElement, card: DOMRect | null, way: Way): Animation | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const rest = getComputedStyle(el).transform;
  const away: Keyframe = card
    ? { transform: toward(el.getBoundingClientRect(), card), opacity: 1 }
    : { transform: "translateY(60px) scale(0.85)", opacity: 0 };
  const place: Keyframe = {
    transform: rest === "none" ? "none" : rest,
    opacity: 1,
  };
  const isIn = way === "in";
  return el.animate(isIn ? [away, place] : [place, away], {
    duration: FLIGHT_MS,
    // In, it overshoots a little and settles; out, it speeds up into the card.
    easing: isIn ? "cubic-bezier(0.2, 1.15, 0.35, 1)" : "cubic-bezier(0.55, 0, 0.75, 0.35)",
    fill: isIn ? "backwards" : "forwards",
  });
}

/** The move from box to card: their middles on each other, box at the
 *  card's width. */
function toward(box: DOMRect, card: DOMRect): string {
  const dx = card.left + card.width / 2 - (box.left + box.width / 2);
  const dy = card.top + card.height / 2 - (box.top + box.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${card.width / box.width})`;
}
