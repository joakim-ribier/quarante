// A few more doodles in the margins of the calendar:
// beside the page on a computer; on a phone, at the page's very edge, where
// no case lies.

import { Doodle, type DoodleKind } from "./Doodle";

interface Spot {
  kind: DoodleKind;
  /** Down the page, in % of its height. */
  top: number;
  /** From the page's left edge, in px; negative, out in the margin. */
  left?: number;
  /** From the page's right edge, in px. */
  right?: number;
  turn: number;
  size: number;
  /** Its ink: red, the sun's yellow, or the page's ink. */
  ink?: "red" | "sun";
  /** Only beside the page, where a computer leaves room. */
  isWideOnly?: boolean;
}

const SPOTS: Spot[] = [
  { kind: "heart", top: 9, left: -90, turn: -12, size: 36, isWideOnly: true },
  { kind: "star", top: 26, left: -96, turn: -8, size: 44, ink: "red", isWideOnly: true },
  { kind: "loop", top: 34, right: -110, turn: 6, size: 52, isWideOnly: true },
  { kind: "spiral", top: 52, left: -104, turn: 0, size: 44, isWideOnly: true },
  { kind: "heart", top: 64, right: -96, turn: 10, size: 38, ink: "red", isWideOnly: true },
  { kind: "sparkle", top: 80, left: -98, turn: 0, size: 44, ink: "sun", isWideOnly: true },
  { kind: "star", top: 90, right: -92, turn: 14, size: 34, isWideOnly: true },
  // On a phone too: by the footer, where the page is empty.
  { kind: "sparkle", top: 97, left: 18, turn: -6, size: 30, ink: "sun" },
  { kind: "star", top: 97.5, right: 22, turn: 12, size: 28, ink: "red" },
];

export function MarginDoodles() {
  return (
    <div className="margin-doodles" aria-hidden="true">
      {SPOTS.map((s, i) => (
        <span
          key={i}
          className={[s.ink, s.isWideOnly && "wide-only"].filter(Boolean).join(" ")}
          style={{ top: `${s.top}%`, left: s.left, right: s.right, transform: `rotate(${s.turn}deg)` }}
        >
          <Doodle kind={s.kind} size={s.size} />
        </span>
      ))}
    </div>
  );
}
