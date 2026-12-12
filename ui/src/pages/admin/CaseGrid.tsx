// The 40 cases as the calendar lays them out: number, title, photo, a band
// of the status's colour, and when the case opens. A filter dims the others, so
// the grid keeps its shape.

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { AdminCase, Status } from "../../api/types";
import { CountdownStamp } from "../../components/Countdown";
import { FramedPhoto } from "../../components/FramedPhoto";
import { Heart, Letter } from "../../components/icons";
import { isLastCase } from "../../lib/app";
import { shortDate } from "../../lib/format";
import { CENTERED } from "../../lib/frame";
import { caseContents, isEmptyCase, statusLabel } from "../../lib/status";
import type { GiftDrag } from "./useGiftDrag";

/** The statuses in the legend, in the order a case goes through them. */
const LEGEND: Status[] = ["todo", "late", "waiting", "ready", "open"];

interface Props {
  cases: AdminCase[];
  /** Whether a case is in the filter; the others are dimmed. */
  keep: (c: AdminCase) => boolean;
  drag: GiftDrag;
}

export function CaseGrid({ cases, keep, drag }: Props) {
  const { t } = useTranslation("admin");
  return (
    <>
      <ul className="case-grid">
        {cases.map((c) => (
          <li key={c.n} className={isLastCase(c.n) ? "wide" : undefined}>
            <CaseTile c={c} isDimmed={!keep(c)} drag={drag} />
          </li>
        ))}
      </ul>
      <ul className="case-legend" aria-label={t("grid.legend")}>
        {LEGEND.map((status) => (
          <li key={status} className={"status-" + status}>
            {t(`grid.statuses.${status}`)}
          </li>
        ))}
      </ul>
    </>
  );
}

function CaseTile({ c, isDimmed, drag }: { c: AdminCase; isDimmed: boolean; drag: GiftDrag }) {
  const { t } = useTranslation("admin");
  const isEmpty = isEmptyCase(c);
  const isCounting = c.status === "waiting" && c.opensAt;
  const held = caseContents(c);
  const name = [t("shared.caseN", { n: c.n }), c.title].filter(Boolean).join(", ");
  const label = t("grid.tile", { name, status: [statusLabel(c), held].filter(Boolean).join(" · ") });
  const replyPhotos = c.reply?.photos.length ?? 0;

  return (
    <Link
      to={`/admin/cases/${c.n}`}
      className={"case-tile status-" + c.status + (isEmpty ? " empty" : "") + (isDimmed ? " dimmed" : "") + drag.className(c)}
      title={label}
      aria-label={label}
      {...drag.bind(c)}
    >
      {c.photo && <FramedPhoto src={c.photo} crop={c.photoCrop ?? CENTERED} className="tile-photo" />}
      {c.message.trim() && (
        <span className="tile-letter" aria-hidden="true">
          <Letter size={15} />
        </span>
      )}
      {c.reply && (
        <span className="tile-reply" aria-hidden="true">
          <Heart filled={c.reply.heart} size={16} />
          {replyPhotos > 0 && replyPhotos}
        </span>
      )}
      <span className="tile-n">{c.n}</span>
      {c.title && <span className="tile-title">{c.title}</span>}
      <span className="tile-when">
        {isCounting && c.opensAt ? (
          <CountdownStamp at={c.opensAt} />
        ) : c.date ? (
          shortDate(c.date)
        ) : (
          t(isEmpty ? "grid.empty" : "grid.undated")
        )}
      </span>
    </Link>
  );
}
