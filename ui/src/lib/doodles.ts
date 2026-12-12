// The ink doodles' shapes, on a 24 px square: drawn on the pages (Doodle)
// and on her keepsake (capturePage).

export const DOODLES = {
  star: "M12 2.5l2.4 6.6 7 .3-5.5 4.4 1.9 6.8L12 16.7l-5.9 3.9 2-6.8L2.6 9.4l7-.3z",
  heart: "M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0112 7.6a4.2 4.2 0 017.5 2.6c0 5.7-7.5 10.3-7.5 10.3z",
  spiral: "M12 12.5c.9-.9 2.6-.1 2.2 1.6-.5 2.2-4 2.6-5.3.4-1.7-2.7.9-6.1 4.4-5.7 4 .4 5.4 4.9 3.1 8-2.7 3.6-8.9 3.1-10.6-1.3",
  sparkle: "M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18",
  loop: "M2 15c3-6 6-6 6-2.5S5 17 7 18.5s6.5-1 8-4.5 3.5-5 5-3.5",
  arrow: "M3 6c5 1 10 5 13 12m0 0l1-5m-1 5l-5-2",
} as const;

export type DoodleKind = keyof typeof DOODLES;
