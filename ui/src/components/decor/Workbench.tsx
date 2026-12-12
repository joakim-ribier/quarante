// What lies around the admin's way in: the tools of whoever wraps the gifts,
// a spool of ribbon, scissors, a roll of tape, a pencil and the list of
// gifts, ticked as they are ready. Decoration only.

import { useTranslation } from "react-i18next";
import "./decor.css";

export function Workbench() {
  return (
    <div className="workbench" aria-hidden="true">
      <RibbonSpool />
      <GiftList />
      <TapeRoll />
      <Pencil />
      <Scissors />
    </div>
  );
}

function RibbonSpool() {
  return (
    <svg className="wb-spool" width="150" height="96" viewBox="0 0 150 96">
      {/* Its loose end, unrolled across the desk. */}
      <path d="M62 64C84 80 96 52 116 58C134 63 128 84 146 88" fill="none" stroke="#a8322a" strokeWidth="11" strokeLinecap="round" />
      <path d="M62 64C84 80 96 52 116 58C134 63 128 84 146 88" fill="none" stroke="#d2503f" strokeWidth="7" strokeLinecap="round" />
      <circle cx="46" cy="46" r="42" fill="#d8bf93" />
      <circle cx="46" cy="46" r="34" fill="#c4402f" />
      <circle cx="46" cy="46" r="28" fill="none" stroke="#a8322a" strokeWidth="1.2" />
      <circle cx="46" cy="46" r="22" fill="none" stroke="#a8322a" strokeWidth="1.2" />
      <circle cx="46" cy="46" r="14" fill="#d8bf93" />
      <circle cx="46" cy="46" r="7" fill="#8a6c3e" />
    </svg>
  );
}

/** The scribbled names of the gifts: no word of them, they are a secret. */
const LIST_LINES = [
  "M28 52c10-3 22 2 34-1s16 2 26 0",
  "M28 74c8-2 18 2 28-1s12 1 18 0",
  "M28 96c12-3 20 2 32-1s18 2 30 0",
  "M28 118c8-2 16 1 24 0",
];

function GiftList() {
  const { t } = useTranslation("admin");
  return (
    <svg className="wb-list" width="130" height="150" viewBox="0 0 130 150">
      <path d="M2 10h126v138H2z" fill="#fffdf6" />
      {/* Torn off a spiral notebook. */}
      {[14, 32, 50, 68, 86, 104].map((x) => (
        <circle key={x} cx={x + 6} cy="10" r="3.4" fill="#ddd3bd" />
      ))}
      <path d="M2 34h126" stroke="#c4402f" strokeWidth="1" opacity="0.6" />
      <text x="12" y="29" fontFamily="Caveat, cursive" fontWeight="700" fontSize="17" fill="#1f2233">
        {t("login.list")}
      </text>
      {LIST_LINES.map((d, i) => (
        <g key={d}>
          <rect x="10" y={44 + i * 22} width="11" height="11" rx="1.5" fill="none" stroke="#1f2233" strokeWidth="1.4" />
          {i < 3 && (
            <path
              d={`M11 ${49 + i * 22}l4 5l8-11`}
              fill="none"
              stroke="#c4402f"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          <path d={d} fill="none" stroke="#3b3f55" strokeWidth="1.6" strokeLinecap="round" opacity={i < 3 ? 0.45 : 0.8} />
        </g>
      ))}
    </svg>
  );
}

function TapeRoll() {
  return (
    <svg className="wb-tape" width="96" height="80" viewBox="0 0 96 80">
      {/* A strip pulled out, ready to be torn. */}
      <path d="M66 52l28 6l-3 13l-28-6z" fill="#eadfb8" opacity="0.85" />
      <circle cx="40" cy="40" r="36" fill="#eadfb8" opacity="0.9" />
      <circle cx="40" cy="40" r="30" fill="none" stroke="#fff" strokeWidth="2" opacity="0.5" />
      <circle cx="40" cy="40" r="22" fill="#c9a66b" />
      <circle cx="40" cy="40" r="17" fill="#efe8d8" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg className="wb-pencil" width="190" height="22" viewBox="0 0 190 22">
      <path d="M0 4h14v14H0z" fill="#e79a9a" />
      <path d="M14 3h12v16H14z" fill="#b9b4a8" />
      <path d="M16 3v16M20 3v16M24 3v16" stroke="#8d887c" strokeWidth="1" />
      <path d="M26 3h134v16H26z" fill="#f2cd5c" />
      <path d="M26 8.3h134M26 13.6h134" stroke="#d9ad2e" strokeWidth="1" />
      <path d="M160 3l24 8l-24 8z" fill="#ecd1a6" />
      <path d="M176 8.3l8 2.7l-8 2.7z" fill="#2c2c34" />
    </svg>
  );
}

function Scissors() {
  return (
    <svg className="wb-scissors" width="130" height="74" viewBox="0 0 130 74">
      <path d="M52 34L126 18L124 25L56 40z" fill="#dfe3e8" stroke="#6b7280" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M52 40L126 56L124 49L56 34z" fill="#c9ced6" stroke="#6b7280" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M36 24L54 36M36 50L54 38" stroke="#c4402f" strokeWidth="8" strokeLinecap="round" />
      <ellipse cx="22" cy="20" rx="17" ry="12" fill="none" stroke="#c4402f" strokeWidth="7" />
      <ellipse cx="22" cy="54" rx="17" ry="12" fill="none" stroke="#c4402f" strokeWidth="7" />
      <circle cx="55" cy="37" r="3.2" fill="#6b7280" />
    </svg>
  );
}
