// Photos thrown on the table (Table): the pile bursts where it lands, each
// photo glides on, slowed as on a cloth, and bounces off the window's edges.
// Positions are the photos' middles, in px; speeds in px/ms, turns in deg/ms.

export interface Point {
  x: number;
  y: number;
}

/** A photo on the table. */
export interface Body extends Point {
  vx: number;
  vy: number;
  /** Its turn, in degrees. */
  r: number;
  vr: number;
}

/** Where a photo's middle may go: the window, less half a photo. */
export interface Room {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One of the hand's moves, as it drags. */
export interface Move extends Point {
  at: number;
}

/** How fast it slows: its speed is divided by e every so many ms. */
const SLOWING_MS = 260;

/** What an edge gives back of a photo's speed. */
const BOUNCE = 0.5;

/** Slower than this, a photo lies still. */
const STILL_SPEED = 0.015;
const STILL_TURN = 0.004;

/** How far back the hand's last moves count in its speed, in ms. */
const SPEED_MS = 80;

/** How fast the photos fly off the pile, around its own speed. */
const SPILL_MIN = 0.35;
const SPILL_MAX = 1.6;

/** How much of the pile's own speed each photo keeps. */
const PILE_SHARE = 0.5;

/** The hand's speed as it lets go: its last moves only. */
export function speedOf(moves: Move[], now: number): Point {
  const last = moves.filter((m) => now - m.at <= SPEED_MS);
  if (last.length < 2) return { x: 0, y: 0 };
  const [from, to] = [last[0], last[last.length - 1]];
  const ms = to.at - from.at;
  return ms > 0 ? { x: (to.x - from.x) / ms, y: (to.y - from.y) / ms } : { x: 0, y: 0 };
}

/** count photos bursting from a pile landed at from, thrown at speed. random
 *  is Math.random, or a fixed one in the tests. */
export function spill(count: number, from: Point, speed: Point, random: () => number): Body[] {
  return Array.from({ length: count }, () => {
    const angle = random() * 2 * Math.PI;
    const away = SPILL_MIN + random() * (SPILL_MAX - SPILL_MIN);
    return {
      x: from.x + (random() - 0.5) * 20,
      y: from.y + (random() - 0.5) * 20,
      vx: speed.x * PILE_SHARE + Math.cos(angle) * away,
      vy: speed.y * PILE_SHARE + Math.sin(angle) * away,
      r: (random() - 0.5) * 36,
      vr: (random() - 0.5) * 0.5,
    };
  });
}

/** Whether it still moves. */
export const isMoving = (b: Body) => Math.hypot(b.vx, b.vy) >= STILL_SPEED || Math.abs(b.vr) >= STILL_TURN;

/** Moves b on by ms within room, bouncing off its edges; at rest, b stops. */
export function glide(b: Body, ms: number, room: Room): Body {
  let { x, y, vx, vy } = b;
  x += vx * ms;
  y += vy * ms;
  if (x < room.left || x > room.right) {
    x = Math.min(room.right, Math.max(room.left, x));
    vx = -vx * BOUNCE;
  }
  if (y < room.top || y > room.bottom) {
    y = Math.min(room.bottom, Math.max(room.top, y));
    vy = -vy * BOUNCE;
  }
  const slowing = Math.exp(-ms / SLOWING_MS);
  const next = { x, y, vx: vx * slowing, vy: vy * slowing, r: b.r + b.vr * ms, vr: b.vr * slowing };
  return isMoving(next) ? next : { ...next, vx: 0, vy: 0, vr: 0 };
}

/** Where b ends, glided until it lies still: for those who ask for less
 *  motion, the photos are simply there. */
export function restOf(b: Body, room: Room): Body {
  let at = b;
  for (let i = 0; i < 1000 && isMoving(at); i++) at = glide(at, 16, room);
  return glide(at, 0, room);
}
