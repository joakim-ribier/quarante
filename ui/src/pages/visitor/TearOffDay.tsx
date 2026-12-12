// The next case's day, on a page of a tear-off calendar. Before its time, a
// touch only swings it on its rings, "patience…" written by it; once a case
// is ready, the page shows its day, and a touch tears it off and opens the
// case: the page underneath already shows the day after.

import { type AnimationEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { GridCase } from "../../api/types";
import { CountdownStamp } from "../../components/Countdown";
import { useNow } from "../../hooks/useNow";
import { calendarPage, daysFromToday, longDate } from "../../lib/format";

interface Props {
  /** The cases ready to open, in order: the first one's day is on the page. */
  ready: GridCase[];
  /** The next locked case's date, as Progress takes it. */
  next?: string;
  nextAt?: string;
  linkTo: (n: number) => string;
}

export function TearOffDay({ ready, next, nextAt, linkTo }: Props) {
  const { t } = useTranslation("visitor");
  const navigate = useNavigate();
  const [moving, setMoving] = useState<"" | "nudged" | "torn">("");
  const [first, second] = ready;
  if (!first && next === undefined) return null;

  const open = () => navigate(linkTo(first.n));
  const touch = () => {
    if (!first) setMoving("nudged");
    else if (matchMedia("(prefers-reduced-motion: reduce)").matches) open();
    else setMoving("torn");
  };
  const settle = (e: AnimationEvent) => {
    if (e.animationName === "page-torn") open();
    if (e.animationName === "patience-written") setMoving("");
  };

  const date = first ? first.date : (next ?? "");
  const label = first
    ? t("progress.openCase", { n: first.n })
    : date
      ? t("progress.nextOn", { date: longDate(date) })
      : t("progress.nextSoon");
  return (
    <button
      type="button"
      className={`tear-off ${first ? "ready" : ""} ${moving}`}
      aria-label={label}
      title={label}
      onClick={touch}
      onAnimationEnd={settle}
    >
      <span className="page under" aria-hidden="true">
        {first && (second ? <Day date={second.date} isReady /> : next !== undefined && <Day date={next} at={nextAt} />)}
      </span>
      <span className="page" aria-hidden="true">
        {first ? <Day date={first.date} isReady /> : <Day date={date} at={nextAt} />}
      </span>
      {/* Written as it swings, too early. */}
      <span className="patience" aria-hidden="true">
        {t("progress.patience")}
      </span>
      <span className="rings" aria-hidden="true">
        <i />
        <i />
      </span>
    </button>
  );
}

/** A page's words: the month, the day, and what is left to wait. */
function Day({ date, at, isReady }: { date: string; at?: string; isReady?: boolean }) {
  const { t } = useTranslation("visitor");
  const now = useNow(60_000);
  const { month, day } = date ? calendarPage(date) : { month: "", day: "?" };
  const days = date ? daysFromToday(date, now) : 0;
  let line: ReactNode = null;
  if (isReady) line = t("progress.toOpen");
  else if (!date) line = t("progress.soon");
  // Its day come, the hours left, as on its case.
  else if (at) line = days > 0 ? t("progress.inDays", { count: days }) : <CountdownStamp at={at} />;
  return (
    <>
      <span className="month">{month}</span>
      <span className="day">{day}</span>
      {line && <span className={isReady ? "in ready" : "in"}>{line}</span>}
    </>
  );
}
