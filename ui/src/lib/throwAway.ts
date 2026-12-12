// A polaroid thrown off the pile (MemoryPile): it leaves at the finger's speed, or
// comes back to its place when the finger let it go too soon.

/** Past this far (px) or this fast (px/ms), it goes. */
const AWAY_PX = 70;
const AWAY_SPEED = 0.35;

/** How far back the finger's last moves count in its speed, in ms. */
const SPEED_MS = 80;

export interface Move {
  x: number;
  at: number;
}

/** The finger's speed as it lets go, in px/ms: its last moves only. */
export function speedOf(moves: Move[], now: number): number {
  const last = moves.filter((m) => now - m.at <= SPEED_MS);
  if (last.length < 2) return 0;
  const [from, to] = [last[0], last[last.length - 1]];
  return to.at > from.at ? (to.x - from.x) / (to.at - from.at) : 0;
}

/** The side it leaves by; null when it comes back. */
export function sideOf(slid: number, speed: number): -1 | 1 | null {
  if (Math.abs(speed) > AWAY_SPEED) return speed < 0 ? -1 : 1;
  if (Math.abs(slid) > AWAY_PX) return slid < 0 ? -1 : 1;
  return null;
}

/** The tilt that goes with a slide, in degrees. */
const turnOf = (slid: number) => slid / 18;

/** Where the finger holds it. */
export function hold(el: HTMLElement, slid: number) {
  el.style.translate = `${slid}px`;
  el.style.rotate = `${turnOf(slid)}deg`;
}

const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Throws it out of the screen from where it is; null when she asks for less
 *  motion. */
export function throwAway(el: HTMLElement, slid: number, side: -1 | 1, speed: number): Animation | null {
  if (isStill()) return null;
  const far = side * (window.innerWidth / 2 + el.offsetWidth);
  // As fast as the finger, within what the eye follows.
  const ms = Math.min(420, Math.max(220, Math.abs(far - slid) / Math.max(Math.abs(speed), 0.1)));
  return el.animate(
    [
      { translate: `${slid}px`, rotate: `${turnOf(slid)}deg` },
      { translate: `${far}px`, rotate: `${side * 24}deg` },
    ],
    { duration: ms, easing: "cubic-bezier(0.25, 0.6, 0.45, 1)", fill: "forwards" },
  );
}

/** Puts it back in its place, with a little spring. */
export function putBack(el: HTMLElement, slid: number) {
  hold(el, 0);
  if (isStill()) return;
  el.animate([{ translate: `${slid}px`, rotate: `${turnOf(slid)}deg` }, {}], { duration: 380, easing: "cubic-bezier(0.3, 1.5, 0.5, 1)" });
}
