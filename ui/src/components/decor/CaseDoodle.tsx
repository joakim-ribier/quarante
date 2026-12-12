// A pencil doodle behind a locked case's number, scribbled while the calendar was
// being made. Fixed by the number, and never about the gift: it gives nothing away.

import { DOODLES } from "../../lib/doodles";
import "./decor.css";

/** Drawn in 24 x 24. Thirteen: in rows of four or five, none comes back under
 *  itself. */
const SCRIBBLES = [
  // A gift.
  "M4 9h16v4H4zM5.5 13v7.5h13V13M12 9v11.5M12 9C10 4 6 4 7 7.5C7.4 8.7 10 9 12 9C14 4 18 4 17 7.5C16.6 8.7 14 9 12 9",
  // A balloon.
  "M12 2.5c4 0 6 3 6 6.2c0 3.6-3 6.8-6 6.8s-6-3.2-6-6.8c0-3.2 2-6.2 6-6.2zM11 15.5l-1 2h4l-1-2M12 17.5c-2 1.5 2 2.5 0 4.5M8.8 8c.3-1.4 1.2-2.2 2.4-2.4",
  // A cup of tea.
  "M5 9h11v5.5c0 3-2 5-5.5 5S5 17.5 5 14.5zM16 10.5c3-.8 4.5.5 4 2.5s-2 2.7-4.3 2.5M8.5 6.5c-1-1.2 1-2 0-3.5M12 6.5c-1-1.2 1-2 0-3.5",
  // A paper plane.
  "M21 4L3 11.5l6 2.5zM9 14l1 6l2.7-4.3M21 4l-8.3 11.7l4.3 2.8z",
  // A cake and its candle.
  "M3.5 20.5h17M5 20.5V14h14v6.5M5 16.5c2 2 3.5-1 5 .5s3 1 4.5-.3s3 1.5 4.5.2M12 14V9M12 7.5c-1.5-1.3-.8-2.7 0-4c.8 1.3 1.5 2.7 0 4",
  DOODLES.star,
  // A tulip.
  "M12 12c-3.5 0-5-2.5-4.7-7c1.5.5 2.3 1.2 2.8 2c.5-1.5 1.1-2.5 1.9-3.5c.8 1 1.4 2 1.9 3.5c.5-.8 1.3-1.5 2.8-2c.3 4.5-1.2 7-4.7 7zM12 12v9.5M12 20c-3 0-5-1.5-5.5-4.5c3 0 5 1.5 5.5 4.5M12 18c2.5 0 4.5-1.2 5-4c-3 0-4.6 1.5-5 4",
  // Mountains.
  "M2.5 19.5L9 7.5l4 7l2.5-3.5l6 8.5zM6.8 11.5l2 1.5l2-1.7",
  // A glass of champagne.
  "M9 3h6l-.5 7c-.2 2-1.2 3-2.5 3s-2.3-1-2.5-3zM12 13v7.5M8.5 20.5h7M9.3 7h5.4",
  // A camera.
  "M3.5 8h4L9 5.5h6L16.5 8h4v11.5h-17zM12 10a3.5 3.5 0 1 0 .01 0z",
  DOODLES.heart,
  // A note of music.
  "M9 18V5.5l10-2V16M9 18a2.5 2.2 0 1 1-2.5-2.2c1.4 0 2.5.9 2.5 2.2M19 16a2.5 2.2 0 1 1-2.5-2.2c1.4 0 2.5.9 2.5 2.2",
  // The sun.
  "M12 8a4 4 0 1 0 .01 0zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7",
];

const TURNS = [-10, 7, -5, 12, -14, 4];

export function CaseDoodle({ n }: { n: number }) {
  return (
    <svg className="case-doodle" viewBox="0 0 24 24" aria-hidden="true" style={{ rotate: `${TURNS[n % TURNS.length]}deg` }}>
      <path d={SCRIBBLES[n % SCRIBBLES.length]} />
    </svg>
  );
}
