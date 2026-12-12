// A red rose laid by the restaurant bill. Decoration only.

import "./decor.css";

const STEM = "#4a6d41";

export function Rose() {
  return (
    <svg className="rose" width="88" height="126" viewBox="10 6 82 116">
      <defs>
        <radialGradient id="rose-petals" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#e2554a" />
          <stop offset="0.6" stopColor="#b5281f" />
          <stop offset="1" stopColor="#7a140f" />
        </radialGradient>
        <linearGradient id="rose-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7fa36a" />
          <stop offset="1" stopColor="#3f6138" />
        </linearGradient>
      </defs>
      <path d="M50 44C53 70 48 92 56 118" fill="none" stroke={STEM} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M51 66l5 -3l-4 6zM50 88l-5 -3l5 6z" fill={STEM} />
      <Leaf transform="translate(52 78) rotate(-28)" />
      <Leaf transform="translate(50 94) rotate(208) scale(0.9)" />
      {/* The sepals, under the flower. */}
      <path d="M50 50C40 52 33 47 30 40l12 3zM50 50c10 2 17 -3 20 -10l-12 3zM50 50c-4 4 -4 8 0 11c4 -3 4 -7 0 -11z" fill="#4f7546" />
      {/* The petals, the outer ones first. */}
      <path
        d="M50 50C32 50 25 36 28 22C33 25 35 22 38 14C44 18 56 18 62 13C65 22 68 25 73 22C75 37 67 50 50 50Z"
        fill="url(#rose-petals)"
      />
      <path d="M28 22C33 36 42 41 50 50C40 49 27 42 28 22ZM73 22C68 36 60 41 50 50C62 49 75 41 73 22Z" fill="#9a1d16" />
      <path d="M36 18C36 8 64 7 65 18C64 31 57 37 50 41C43 37 36 30 36 18Z" fill="#cc3a30" />
      <path d="M40 17C42 10 60 10 61 17C60 24 41 25 40 17Z" fill="#8c1812" />
      <path d="M44 17c2 -4 12 -4 13 0c-1 4 -9 4 -9 1c0 -2 5 -2 5 0" fill="none" stroke="#e8776d" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M37 22C42 31 56 31 64 22" fill="none" stroke="#8c1812" strokeWidth="1.2" />
    </svg>
  );
}

function Leaf({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0C6 -12 22 -13 31 0C22 11 7 11 0 0Z" fill="url(#rose-leaf)" />
      <path d="M1 0H28M9 0l5 -6M9 0l5 5M16 0l5 -5M16 0l5 4" fill="none" stroke="#31502c" strokeWidth="0.8" />
    </g>
  );
}
