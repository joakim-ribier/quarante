// A deep red wax seal with initials pressed into it.

import { useId } from "react";
import "./WaxSeal.css";

/** The seal's irregular outline: a circle whose edge wobbles like melted
 *  wax, the same on every render. */
function blob(): string {
  const pts: [number, number][] = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 46 + 3.2 * Math.sin(i * 2.7) + 2 * Math.cos(i * 4.1);
    pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
  }
  // Smooth closed curve through the points (midpoint quadratic curves).
  const mid = (p: [number, number], q: [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const start = mid(pts[count - 1], pts[0]);
  let d = `M ${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % count]);
    d += ` Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  }
  return d + " Z";
}
const OUTLINE = blob();

export function WaxSeal({ initials, size }: { initials: string; size: number }) {
  const id = useId();
  const fontSize = initials.length > 2 ? 24 : 30;
  return (
    <svg className="wax" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id={`wax${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#c8382c" />
          <stop offset="0.55" stopColor="#9b1d16" />
          <stop offset="1" stopColor="#5e0d09" />
        </radialGradient>
        <radialGradient id={`well${id}`} cx="55%" cy="60%" r="60%">
          <stop offset="0" stopColor="#a3231b" />
          <stop offset="1" stopColor="#7c150f" />
        </radialGradient>
      </defs>
      <path d={OUTLINE} fill={`url(#wax${id})`} />
      {/* The pressed well: dark rim above-left, light rim below-right. */}
      <circle cx="50" cy="50" r="31" fill={`url(#well${id})`} />
      <circle
        cx="50"
        cy="50"
        r="31"
        fill="none"
        stroke="#4a0906"
        strokeWidth="2.4"
        strokeDasharray="70 200"
        strokeDashoffset="-150"
        opacity="0.7"
      />
      <circle
        cx="50"
        cy="50"
        r="31"
        fill="none"
        stroke="#e8705f"
        strokeWidth="1.6"
        strokeDasharray="70 200"
        strokeDashoffset="-50"
        opacity="0.6"
      />
      <circle cx="50" cy="50" r="26" fill="none" stroke="#5e0d09" strokeWidth="0.8" opacity="0.6" />
      {/* Initials pressed in: a light edge below, the letters in shadow. */}
      <g fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontWeight="700" fontSize={fontSize} textAnchor="middle">
        <text x="51" y={50 + fontSize / 3 + 1.2} fill="#e8705f" opacity="0.55">
          {initials}
        </text>
        <text x="50" y={50 + fontSize / 3} fill="#5a0b07">
          {initials}
        </text>
      </g>
      {/* A gloss on the wax. */}
      <ellipse cx="33" cy="24" rx="10" ry="4.5" fill="#fff" opacity="0.18" transform="rotate(-28 33 24)" />
    </svg>
  );
}
