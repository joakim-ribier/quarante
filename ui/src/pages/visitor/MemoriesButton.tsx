// Two little polaroids in the corner of the window lead to her memories
// (MemoriesView); dragged onto the page, they spread there (usePileThrow).

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { usePileThrow } from "../../hooks/usePileThrow";
import type { Point } from "../../lib/table";

export function MemoriesButton({ onThrow }: { onThrow: (at: Point, speed: Point) => void }) {
  const { t } = useTranslation("visitor");
  const thrown = usePileThrow(onThrow);
  return (
    <Link to="/memories" className="round-btn memories-btn" aria-label={t("memoryPile.label")} title={t("memoryPile.hint")} {...thrown}>
      {/* In the day's colours at night too: on white paper, they show on the dark. */}
      <svg data-theme="notebook" width="46" height="46" viewBox="0 0 58 58" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <g transform="rotate(13 33 30)">
          <path className="paper" d="M17.5 10.5c9-.6 18-.5 27 0 .5 11.8.4 23.5-.2 35.2-9 .5-17.8.5-26.6-.1-.5-11.7-.6-23.4-.2-35.1z" />
        </g>
        <g transform="rotate(-9 27 30)">
          <path
            className="paper"
            d="M12.5 11.5c9.2-.7 18.5-.6 27.8-.1.5 12.2.4 24.3-.2 36.5-9.2.5-18.3.5-27.4-.1-.5-12.1-.6-24.2-.2-36.3z"
          />
          <path className="picture" d="M16 15.2c7-.4 14-.4 21 0 .3 7.3.3 14.5-.1 21.8-7 .4-13.9.4-20.8 0-.3-7.3-.4-14.5-.1-21.8z" />
          <path className="heart" d="M26.5 32.3c-3.9-2.8-6.3-5.3-5.9-8.2.4-2.7 4-3.3 5.9-.2 1.9-3.1 5.5-2.5 5.9.2.4 2.9-2 5.4-5.9 8.2z" />
        </g>
      </svg>
    </Link>
  );
}
