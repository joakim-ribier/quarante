// A pair of gold hoops with a pearl, left on the desk by the hand-written
// note. Decoration only.

import "./decor.css";

export function Earrings() {
  return (
    <svg className="earrings" width="100" height="92" viewBox="6 6 98 90" aria-hidden="true">
      <defs>
        <linearGradient id="earring-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe9b4" />
          <stop offset="0.45" stopColor="#cfa549" />
          <stop offset="1" stopColor="#85601c" />
        </linearGradient>
        {/* Lit from the top left, a pink sheen, light coming back from the
            paper along its lower edge. */}
        <radialGradient id="earring-pearl" cx="0.36" cy="0.3" r="0.78">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#f8f0ea" />
          <stop offset="0.68" stopColor="#dccbc4" />
          <stop offset="0.88" stopColor="#a8979a" />
          <stop offset="1" stopColor="#cfc0ba" />
        </radialGradient>
      </defs>
      <Earring x={38} y={36} turn={14} />
      <Earring x={70} y={48} turn={-16} />
    </svg>
  );
}

/** One earring: the hoop, its clasp, a pearl hanging in its gold cap. */
function Earring({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <circle r="21" fill="none" stroke="url(#earring-gold)" strokeWidth="4" />
      <path d="M-15 -12a19 19 0 0 1 12 -8" fill="none" stroke="#fff6d8" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="-2.5" y="-25" width="5" height="6" rx="1.5" fill="#8a6620" />
      <path d="M0 21v5" stroke="#b98f3a" strokeWidth="2" />
      <circle cy="35" r="9.5" fill="url(#earring-pearl)" />
      <path d="M-3.5 27a5 5 0 0 1 7 0l-1 1.5h-5z" fill="url(#earring-gold)" />
      <ellipse cx="-3" cy="31.5" rx="2.4" ry="1.6" fill="#fff" transform="rotate(-35 -3 31.5)" />
    </g>
  );
}
