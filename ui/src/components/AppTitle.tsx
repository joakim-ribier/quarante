// The calendar's title, as big as a page's heading: her calendar's and the
// admin's login.

import { APP_NAME } from "../lib/app";
import { AppWord } from "./AppName";
import { Doodle } from "./decor/Doodle";
import "./AppTitle.css";

/** A big hand-written 40, and "quarante" with its "an" stamped. */
export function AppTitle() {
  return (
    <h1 className="title-40" aria-label={APP_NAME}>
      <span className="big40" aria-hidden="true">
        40
        <Doodle kind="sparkle" size={30} className="title-sparkle" />
      </span>
      <span className="word">
        <AppWord />
      </span>
    </h1>
  );
}
