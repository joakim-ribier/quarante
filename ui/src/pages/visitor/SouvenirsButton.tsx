// A little souvenir card above her memories' button leads to her souvenirs
// (SouvenirsView); dragged onto the page, they spread there (usePileThrow).
// Greyed while she has made none: it says they will come.

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { usePileThrow } from "../../hooks/usePileThrow";
import type { Point } from "../../lib/table";

interface Props {
  count: number;
  onThrow: (at: Point, speed: Point) => void;
}

export function SouvenirsButton({ count, onThrow }: Props) {
  const { t } = useTranslation("visitor");
  const thrown = usePileThrow(onThrow);
  const icon = (
    // In the day's colours at night too, as the memories' button.
    <svg data-theme="notebook" width="44" height="44" viewBox="0 0 58 58" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <g transform="rotate(-7 29 29)">
        <path className="paper" d="M11 11.5c12-.6 24-.5 36 0 .5 11.6.4 23.3-.2 35-12 .5-23.8.5-35.6-.1-.5-11.6-.6-23.3-.2-34.9z" />
        <path className="frame" d="M15.5 16c9-.4 18-.4 27 0 .3 8.5.3 17-.1 25.5-9 .4-17.9.4-26.8 0-.3-8.5-.4-17-.1-25.5z" />
        <path className="picture" d="M19 20c4.5-.3 9-.3 13.5 0 .2 4.6.2 9.2 0 13.8-4.5.2-9 .2-13.5 0-.2-4.6-.3-9.2 0-13.8z" />
        <path className="line" d="M35.5 23.5h4M35.5 28h4M19.5 38.5h12" />
        <path className="heart" d="M41 39.8c-2.6-1.9-4.2-3.5-3.9-5.4.3-1.8 2.6-2.2 3.9-.1 1.3-2.1 3.6-1.7 3.9.1.3 1.9-1.3 3.5-3.9 5.4z" />
      </g>
    </svg>
  );
  if (count === 0) {
    return (
      <button type="button" className="round-btn souvenirs-btn" disabled title={t("souvenirPile.none")} aria-label={t("souvenirPile.none")}>
        {icon}
      </button>
    );
  }
  return (
    <Link
      to="/souvenirs"
      className="round-btn souvenirs-btn"
      aria-label={t("souvenirPile.label")}
      title={t("souvenirPile.hint")}
      {...thrown}
    >
      {icon}
    </Link>
  );
}
