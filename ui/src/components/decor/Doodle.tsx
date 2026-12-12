// Ink doodles for the margins, as if drawn with the pen that wrote the
// cases. Decoration only: hidden from screen readers.

import { DOODLES, type DoodleKind } from "../../lib/doodles";
import "./decor.css";

export type { DoodleKind };

interface Props {
  kind: DoodleKind;
  size?: number;
  className?: string;
}

export function Doodle({ kind, size = 28, className }: Props) {
  return (
    <svg
      className={"doodle " + (className ?? "")}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={DOODLES[kind]} />
    </svg>
  );
}
