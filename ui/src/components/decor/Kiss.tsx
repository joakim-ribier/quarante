// A lipstick kiss by the signature, printed on the paper: patchy, with the
// creases of the lips. Decoration only.

import { useId } from "react";
import { CREASES, KISS_BOX, LOWER_LIP, UPPER_LIP } from "../../lib/kiss";
import "./decor.css";

export function Kiss() {
  const id = useId();
  return (
    <svg className="kiss" width="74" height="46" viewBox={`0 0 ${KISS_BOX.width} ${KISS_BOX.height}`} aria-hidden="true">
      <defs>
        {/* A print never takes evenly: grain in the ink. */}
        <filter id={`${id}-print`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.5" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${id}-print)`} fill="var(--accent)">
        <path d={UPPER_LIP} />
        <path d={LOWER_LIP} />
      </g>
      <g stroke="#fbf6ea" strokeWidth="1.1" strokeLinecap="round" opacity="0.55">
        {CREASES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
