// How far she is: the 40 cases, each crossed in red once opened, filled
// once she made its souvenir, and the
// next one's day on a tear-off calendar (TearOffDay).

import { useTranslation } from "react-i18next";
import type { GridCase } from "../../api/types";
import { TearOffDay } from "./TearOffDay";

interface Props {
  cases: GridCase[];
  /** The cases she made her souvenir of. */
  souvenirs: number[];
  /** The next case's date; empty when not set yet ("bientôt"), undefined
   *  when no case is left to come. */
  next?: string;
  /** When that case opens (ISO), if it is activated. */
  nextAt?: string;
  /** Where case n leads. */
  linkTo: (n: number) => string;
}

export function Progress({ cases, souvenirs, next, nextAt, linkTo }: Props) {
  const { t } = useTranslation("visitor");
  const ready = cases.filter((c) => c.state === "ready");
  return (
    <section className="progress" aria-label={t("progress.label")}>
      <CaseBoxes cases={cases} souvenirs={souvenirs} />
      {/* Anew once her calendar changes: the page torn off is gone then. */}
      <TearOffDay key={ready.map((c) => c.n).join() + next} ready={ready} next={next} nextAt={nextAt} linkTo={linkTo} />
    </section>
  );
}

/** A box's side in its drawing; on screen, calendar.css sizes it. */
const BOX = 12;

/** A corner, moved by under a pixel as a hand would draw it: the same for a
 *  case on every visit. */
const wobble = (n: number, corner: number) => (((n * 37 + corner * 53) % 7) - 3) / 4;

function CaseBoxes({ cases, souvenirs }: { cases: GridCase[]; souvenirs: number[] }) {
  const { t } = useTranslation("visitor");
  const opened = cases.filter((c) => c.state === "open").length;
  const count = t("progress.count", { count: opened, total: cases.length });
  const label = souvenirs.length ? `${count}${t("progress.souvenirs", { count: souvenirs.length })}` : count;
  return (
    <div className="case-boxes" role="img" aria-label={label}>
      {cases.map((c) => {
        const w = (corner: number) => wobble(c.n, corner);
        return (
          <svg key={c.n} width={BOX} height={BOX} viewBox={`-1 -1 ${BOX + 2} ${BOX + 2}`} aria-hidden="true">
            <path
              className={souvenirs.includes(c.n) ? "box kept" : "box"}
              d={`M${w(0)} ${w(1)}L${BOX + w(2)} ${w(3)}L${BOX + w(4)} ${BOX + w(5)}L${w(6)} ${BOX + w(7)}Z`}
            />
            {c.state === "open" && <path className="cross" d={`M2 2L${BOX - 1} ${BOX - 1}M${BOX - 2} 1L1 ${BOX - 2}`} />}
          </svg>
        );
      })}
    </div>
  );
}
