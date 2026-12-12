// A plane folded out of a page of the notebook, flying off to the next trip: its
// way behind it, dashed in pencil.

export function PaperPlane() {
  return (
    <svg className="paper-plane" width="200" height="130" viewBox="0 0 200 130" aria-hidden="true">
      <path
        d="M6 108C34 122 66 116 82 94C96 74 88 52 73 55C58 58 62 84 86 86C108 88 122 78 134 66"
        fill="none"
        stroke="var(--pencil)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="5 6"
        opacity="0.75"
      />
      <g className="plane" transform="translate(126 8) scale(1.08)" strokeLinejoin="round">
        {/* The far wing, the fold in its shade, the near wing. */}
        <path d="M62 0L0 25L21 35z" fill="#fffdf6" />
        <path d="M62 0L21 35L25 57L31 40z" fill="#cfc5ad" />
        <path d="M62 0L31 40L49 51z" fill="#f4eedf" />
        {/* The page's ruled lines, folded with it. */}
        <g stroke="#3d6fb5" strokeWidth="0.7" opacity="0.4">
          <path d="M9 21.4L27 29.9M19 17.3L35 23.1M29 13.3L43 16.2" />
          <path d="M36 33.5L51 43M42 25.8L54 34" />
        </g>
        <path d="M62 0L0 25L21 35zM62 0L31 40L49 51zM21 35L25 57L31 40" fill="none" stroke="#5d5a50" strokeWidth="1" opacity="0.7" />
      </g>
    </svg>
  );
}
