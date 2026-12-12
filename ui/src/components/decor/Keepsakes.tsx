// What lies on the desk under the calendar's header: a paper plane, a
// cinema ticket, a rose and a restaurant bill. Decoration only.

import { useTranslation } from "react-i18next";
import { PaperPlane } from "./PaperPlane";
import { Rose } from "./Rose";
import "./decor.css";

export function Keepsakes() {
  return (
    <div className="keepsakes" aria-hidden="true">
      <CinemaTicket />
      <PaperPlane />
      <Rose />
      <RestaurantBill />
    </div>
  );
}

function CinemaTicket() {
  const { t } = useTranslation("visitor");
  return (
    <svg className="cinema-ticket" width="168" height="72" viewBox="0 0 168 72">
      {/* Notched on both ends, like a torn-off ticket. */}
      <path d="M0 0h168v26a10 10 0 000 20v26H0V46a10 10 0 000-20z" fill="#f3d9a4" />
      <path d="M126 4v64" stroke="#b08a4a" strokeWidth="1.2" strokeDasharray="3 3" />
      <g fontFamily="'Special Elite', monospace" fill="#6b4f22">
        <text x="16" y="24" fontSize="15" letterSpacing="2">
          {t("keepsakes.cinema")}
        </text>
        <text x="16" y="42" fontSize="8.5" letterSpacing="0.5">
          {t("keepsakes.show")}
        </text>
        <text x="16" y="56" fontSize="8.5" letterSpacing="0.5">
          {t("keepsakes.seat")}
        </text>
        <text x="147" y="36" fontSize="9" letterSpacing="1" textAnchor="middle" transform="rotate(-90 147 36)">
          N° 0040
        </text>
      </g>
    </svg>
  );
}

/** The bill of a dinner for two, torn off the till; the prices are a secret. */
const BILL_LINES = ["champagne", "mains", "dessert"] as const;

/** Its torn ends, across 120 px: twelve teeth, left to right at the top,
 *  back at the bottom. */
const TORN_TOP = "l5 -4l5 4".repeat(12);
const TORN_BOTTOM = "l-5 4l-5 -4".repeat(12);
const BILL = `M0 10${TORN_TOP}V206${TORN_BOTTOM}z`;

/** The barcode's bars: where each starts and how wide it is. */
const BARS = [0, 3, 5, 9, 12, 14, 19, 22, 24, 28, 33, 35, 38, 43, 45, 49, 52, 57, 59, 62].map((x, i) => ({
  x,
  width: i % 3 === 0 ? 2 : 1,
}));

function RestaurantBill() {
  const { t } = useTranslation("visitor");
  return (
    <svg className="restaurant-bill" width="132" height="226" viewBox="-4 -8 132 226">
      <defs>
        {/* Folded in two in a pocket: each half takes the light its own way. */}
        <linearGradient id="bill-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="0.5" stopColor="#f1ebdd" />
          <stop offset="0.505" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#eee7d6" />
        </linearGradient>
        <linearGradient id="bill-clip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dfa0" />
          <stop offset="0.5" stopColor="#c99f45" />
          <stop offset="1" stopColor="#8d6a24" />
        </linearGradient>
      </defs>
      <path d={BILL} fill="url(#bill-paper)" />
      <path d="M0 108h120" stroke="#8a7f66" strokeWidth="0.6" opacity="0.35" />
      <g fontFamily="'Special Elite', monospace" fill="#4b4840">
        <text x="60" y="36" fontSize="13" letterSpacing="1.5" textAnchor="middle">
          0’40 ans
        </text>
        <text x="60" y="48" fontSize="6.5" letterSpacing="0.6" textAnchor="middle">
          {t("keepsakes.table")}
        </text>
        <path d="M10 56h100" stroke="#4b4840" strokeWidth="0.7" strokeDasharray="2.5 2" opacity="0.6" />
        {BILL_LINES.map((item, i) => (
          <g key={item} fontSize="7.5">
            <text x="10" y={70 + i * 13}>
              {t(`keepsakes.${item}`)}
            </text>
            <text x="110" y={72 + i * 13} textAnchor="end">
              ****
            </text>
          </g>
        ))}
        <path d="M10 116h100M10 118.500h100" stroke="#4b4840" strokeWidth="0.6" opacity="0.6" />
        <text x="10" y="133" fontSize="10.5" letterSpacing="0.5">
          {t("keepsakes.total")}
        </text>
        <text x="110" y="135" fontSize="10.5" textAnchor="end">
          ****
        </text>
        {BARS.map(({ x, width }) => (
          <rect key={x} x={28 + x} y="176" width={width} height="14" />
        ))}
        <text x="60" y="199" fontSize="5.5" letterSpacing="1" textAnchor="middle">
          {t("keepsakes.thanks")}
        </text>
      </g>
      {/* The waiter's pen: the total circled, a word under it. */}
      <g fill="none" stroke="#c4402f" strokeWidth="1.3" strokeLinecap="round">
        <path d="M113 124c-9-5-32-4-34 4c-2 9 35 10 38 1c1-5-8-8-19-7" />
        <path d="M106 158c-2.5-4-7.5-1-5 2.5l5 5l5-5c2.5-3.5-2.5-6.5-5-2.5z" fill="#c4402f" />
      </g>
      <text
        x="53"
        y="166"
        fontFamily="Caveat, cursive"
        fontWeight="700"
        fontSize="15.5"
        fill="#c4402f"
        textAnchor="middle"
        transform="rotate(-4 53 166)"
      >
        {t("keepsakes.birthday")}
      </text>
      {/* The clip: its long wire behind the paper, hence cut at the edge. */}
      <path d="M11 8v15a4 4 0 0 0 8 0V1a5.5 5.5 0 0 0-11 0v7" fill="none" stroke="url(#bill-clip)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
