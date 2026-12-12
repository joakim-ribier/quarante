// The admin's hand-written line on the calendar, with an arrow down to the
// cases and a pair of earrings left beside it.

import { Doodle } from "./Doodle";
import { Earrings } from "./Earrings";
import "./decor.css";

export function HandNote({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p className="hand-note">
      <span>{text}</span>
      <Doodle kind="arrow" size={34} className="hand-note-arrow" />
      <Earrings />
    </p>
  );
}
