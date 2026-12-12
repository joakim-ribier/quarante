// Who the calendar is for and the day it starts, on a gift's cardboard tag: laid
// on the notebook with its string, over a blot of ink.

import { useTranslation } from "react-i18next";
import { shortDate } from "../../lib/format";
import "./decor.css";

interface Props {
  recipient: string;
  /** YYYY-MM-DD. */
  date: string;
}

export function GiftTag({ recipient, date }: Props) {
  const { t } = useTranslation();
  return (
    <div className="gift-tag">
      <InkBlot />
      <div className="tag-card">
        {recipient && <span className="tag-for">{t("for", { name: recipient })}</span>}
        <span className="tag-date">{shortDate(date, true)}</span>
      </div>
      <TagString />
    </div>
  );
}

function InkBlot() {
  return (
    <svg className="ink-blot" width="92" height="74" viewBox="0 0 92 74" fill="currentColor" aria-hidden="true">
      <path d="M40 13c7-5 13 1 19-1c7-2 12 3 11 10c-1 5 6 7 7 13c1 7-6 9-8 14c-2 6-8 10-14 7c-5-2-8 3-14 3c-7 0-9-7-14-10c-6-3-13-5-12-13c1-6 7-7 10-12c3-5 9-7 15-11z" />
      {/* The drops it threw as it fell. */}
      <path d="M72 14c2-3 6-6 8-5c2 2-2 5-5 7c-2 1-4 0-3-2z" />
      <circle cx="85" cy="5" r="2" />
      <circle cx="83" cy="46" r="3" />
      <circle cx="89" cy="54" r="1.4" />
      <circle cx="62" cy="66" r="2.6" />
      <circle cx="70" cy="70" r="1.3" />
    </svg>
  );
}

/** Through the tag's hole and away, its end loose. */
function TagString() {
  return (
    <svg className="tag-string" width="64" height="58" viewBox="0 0 64 58" fill="none" strokeLinecap="round" aria-hidden="true">
      <g stroke="#b5483a" strokeWidth="2">
        <path d="M45 40C30 43 14 37 12 25C10 13 25 8 31 17C36 26 20 33 3 27" />
        <path d="M45 40C33 33 30 22 38 12C42 7 47 5 52 2" />
      </g>
      <path
        d="M45 40C30 43 14 37 12 25C10 13 25 8 31 17C36 26 20 33 3 27M45 40C33 33 30 22 38 12C42 7 47 5 52 2"
        stroke="#f3e3d3"
        strokeWidth="1"
        strokeDasharray="2 4"
      />
    </svg>
  );
}
