// The app's name as the calendar's title writes it: "40 quarante", the 40
// hand-written and the "an" stamped in the accent colour. It scales with the
// surrounding font size.

import { APP_NAME } from "../lib/app";
import "./AppName.css";

/** The name, inline: in a bar, a heading, a tape. */
export function AppName() {
  return (
    <span className="app-name" aria-label={APP_NAME}>
      <span className="app-40" aria-hidden="true">
        40
      </span>
      <AppWord />
    </span>
  );
}

/** "quarante" with its "an" stamped; the calendar's title sets the 40 apart. */
export function AppWord() {
  return (
    <span className="app-word" aria-hidden="true">
      quar<span className="an">an</span>te
    </span>
  );
}
