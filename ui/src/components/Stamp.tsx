// A postage stamp with perforated edges, carrying a case's number. The large
// one (the case page) also gets a postmark with the opening day.

import { useId } from "react";
import { APP_NAME } from "../lib/app";
import "./Stamp.css";

interface Props {
  n: number;
  /** Width in px; the height follows (5:6). */
  size: number;
  /** Postmark text, e.g. "16 JANV. 2027"; large stamps only. */
  postmark?: string;
  className?: string;
}

const W = 50;
const H = 60;
const HOLE = 2.2;
const STEP = 5;

function holes(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let x = 0; x <= W; x += STEP) out.push({ x, y: 0 }, { x, y: H });
  for (let y = STEP; y < H; y += STEP) out.push({ x: 0, y }, { x: W, y });
  return out;
}
const HOLES = holes();

export function Stamp({ n, size, postmark, className }: Props) {
  const id = useId();
  const big = postmark !== undefined;
  return (
    <span className={"stamp-wrap " + (className ?? "")} aria-hidden="true" style={{ width: size, height: (size * H) / W }}>
      <svg viewBox={`-1 -1 ${W + 2} ${H + 2}`} width="100%" height="100%">
        <defs>
          <mask id={`perf${id}`}>
            <rect x="-1" y="-1" width={W + 2} height={H + 2} fill="#fff" />
            {HOLES.map((h, i) => (
              <circle key={i} cx={h.x} cy={h.y} r={HOLE} fill="#000" />
            ))}
          </mask>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="#fffdf7" mask={`url(#perf${id})`} />
        <rect x="5" y="5" width={W - 10} height={H - 10} fill="var(--accent)" />
        <rect x="7.5" y="7.5" width={W - 15} height={H - 15} fill="none" stroke="#fffdf7" strokeWidth="0.8" opacity="0.7" />
        <text
          x={W / 2}
          y={big ? 35 : 38}
          textAnchor="middle"
          fontFamily="'Special Elite', monospace"
          fontSize={n < 10 ? 28 : 24}
          fill="#fffdf7"
        >
          {n}
        </text>
        {big && (
          // The name fits the stamp's inner frame, whatever its length.
          <text
            x={W / 2}
            y={48}
            textAnchor="middle"
            textLength={W - 14}
            lengthAdjust="spacingAndGlyphs"
            fontFamily="'Special Elite', monospace"
            fontSize="5"
            fill="#fffdf7"
            opacity="0.9"
          >
            {APP_NAME.toUpperCase()}
          </text>
        )}
      </svg>
      {big && postmark && <Postmark text={postmark} />}
    </span>
  );
}

/** The round cancellation stamp with wavy lines, half over the stamp. */
function Postmark({ text }: { text: string }) {
  const id = useId();
  return (
    <svg className="postmark" viewBox="0 0 120 70" aria-hidden="true">
      <defs>
        <path id={`arc${id}`} d="M 16 35 A 19 19 0 1 1 54 35" />
      </defs>
      <g fill="none" stroke="var(--ink)" strokeWidth="1.6" opacity="0.55">
        <circle cx="35" cy="35" r="26" />
        <circle cx="35" cy="35" r="15" />
        {[24, 32, 40, 48].map((y) => (
          <path key={y} d={`M 64 ${y} q 7 -5 14 0 t 14 0 t 14 0 t 12 0`} />
        ))}
      </g>
      <text fontFamily="'Special Elite', monospace" fontSize="7" fill="var(--ink)" opacity="0.6" letterSpacing="0.5">
        <textPath href={`#arc${id}`} startOffset="50%" textAnchor="middle">
          {text}
        </textPath>
      </text>
      <text x="35" y="38.5" textAnchor="middle" fontFamily="'Special Elite', monospace" fontSize="8" fill="var(--ink)" opacity="0.6">
        ♥
      </text>
    </svg>
  );
}
