// The lipstick kiss's drawing, in a 100 × 62 box: the page's SVG (Kiss) and
// the capture's canvas draw the same lips.

export const KISS_BOX = { width: 100, height: 62 };

/** The upper lip, with its bow. */
export const UPPER_LIP = "M4 31C14 19 27 9 39 12c5 1 9 5 11 8 2-3 6-7 11-8 12-3 25 7 35 19-16-2-31 0-46 2-15-2-30-4-46-2z";
/** The lower lip. */
export const LOWER_LIP = "M5 34c15 2 30 3 45 3s30-1 45-3c-9 14-26 24-45 24S14 48 5 34z";

/** Creases of the lips, from the middle outwards. */
export const CREASES = [
  "M50 21v-6",
  "M43 19l-2-6",
  "M57 19l2-6",
  "M35 18l-4-6",
  "M65 18l4-6",
  "M26 20l-5-5",
  "M74 20l5-5",
  "M50 37v9",
  "M42 37l-2 9",
  "M58 37l2 9",
  "M33 36l-5 8",
  "M67 36l5 8",
  "M24 35l-6 6",
  "M76 35l6 6",
];
