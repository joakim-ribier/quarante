// What makes each case look hand-placed: a tilt, a tape colour and a stand-in
// photo, fixed by its number so they stay the same from one visit to the next.

import { isLastCase } from "./app";

/** Below this width there is no room around the page (see calendar.css):
 *  no collage, nor photos thrown on the table (usePileThrow). */
export const COLLAGE_MIN_WIDTH = 700;

const TILTS = [-2.2, 1.6, -1.2, 2.4, -1.8, 1.1];
const TAPES = ["#9fd3c1", "#f4b6c2", "#f2cf66", "#a9c4ea"];
/** The stand-in photos' gradients: three colours, top left to bottom right. */
const STAND_INS: [string, string, string][] = [
  ["#f2a65a", "#d9645a", "#5b3a7a"],
  ["#7fc4c9", "#3f7f9c", "#1f3a5f"],
  ["#e8b88a", "#c97b6a", "#6b3f5c"],
  ["#b9d48a", "#6fa06a", "#2f5b4f"],
];

export function tilt(n: number): number {
  return isLastCase(n) ? 0 : TILTS[n % TILTS.length];
}

export function tape(n: number): string {
  return TAPES[n % TAPES.length];
}

export function standInColors(n: number): [string, string, string] {
  return STAND_INS[n % STAND_INS.length];
}

/** The stand-in photo of case n, as a CSS background. */
export function standIn(n: number): string {
  const [a, b, c] = standInColors(n);
  return `linear-gradient(150deg,${a},${b} 55%,${c})`;
}

/** The polaroid photo's proportions (width / height), for the crop too. */
export const PHOTO_ASPECT = 276 / 262;

/** What a memory's title and when are, each at most (server:
 *  gift/validate.go): one line under the photo. */
export const MEMORY_TITLE_MAX = 30;
export const MEMORY_WHEN_MAX = 20;

/** Between a memory's title and its when, on its polaroid. */
const CAPTION_JOIN = " · ";

/** A caption on her souvenir, at most: a memory's whole, its title and
 *  when (server: gift.maxCaption). */
export const CAPTION_MAX = MEMORY_TITLE_MAX + CAPTION_JOIN.length + MEMORY_WHEN_MAX;

/** The words on a memory's polaroid: "Cassis · été 2019", or one of them,
 *  or nothing. */
export function memoryCaption(p: { title: string; when: string }): string {
  return [p.title, p.when].filter(Boolean).join(CAPTION_JOIN);
}
