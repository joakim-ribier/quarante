// Her calendar's page: header, progress, the post-it when a case is
// waiting, the hand-written note, the grid of cases and the signature. Her
// calendar shows it (Calendar), and so does the admin's preview, under the
// case it plays; linkTo says where a case leads in each.

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CalendarData } from "../../api/types";
import { CollagePage } from "../../components/decor/CollagePage";
import { Doodle } from "../../components/decor/Doodle";
import { HandNote } from "../../components/decor/HandNote";
import { Kiss } from "../../components/decor/Kiss";
import { MarginDoodles } from "../../components/decor/MarginDoodles";
import { CalendarHeader } from "./CalendarHeader";
import { CaseCard } from "./CaseCard";
import { Progress } from "./Progress";
import { ReadyPostit } from "./ReadyPostit";
import "./calendar.css";

interface Props {
  data: CalendarData;
  /** The button in the corner, which turns the pages to night or day. */
  themeToggle: ReactNode;
  /** Where case n leads. */
  linkTo: (n: number) => string;
  /** The locked cases lead there too (the admin's preview). */
  opensLocked?: boolean;
}

export function CalendarView({ data, themeToggle, linkTo, opensLocked }: Props) {
  const { t } = useTranslation("visitor");
  const { settings, cases, next, nextAt, memories, souvenirs } = data;
  const ready = cases.filter((c) => c.state === "ready").map((c) => c.n);
  const openable = cases.filter((c) => c.state !== "locked").map((c) => c.n);
  const anyLocked = cases.some((c) => c.state === "locked");
  return (
    <CollagePage photos={memories} openable={openable} className="calendar">
      <MarginDoodles />
      {themeToggle}
      <CalendarHeader settings={settings} />
      <Progress
        cases={cases}
        souvenirs={souvenirs.map((s) => s.n)}
        next={anyLocked ? (next ?? "") : undefined}
        nextAt={nextAt}
        linkTo={linkTo}
      />
      <ReadyPostit ready={ready} linkTo={linkTo} />
      <HandNote text={settings.note || t("placeholders.note")} />

      <section className="grid" aria-label={t("calendar.grid", { total: cases.length })}>
        {cases.map((c) => (
          <CaseCard key={c.n} c={c} initials={settings.initials} to={linkTo(c.n)} opensLocked={opensLocked} />
        ))}
      </section>

      <footer className="cal-footer">
        <span>{settings.signature || t("placeholders.signature")}</span>
        <Doodle kind="heart" className="footer-heart" />
        <Kiss />
      </footer>
    </CollagePage>
  );
}
