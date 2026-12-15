// The 40 cases at a glance: as the calendar's grid (the default) or as a
// list, the titles readable. The choice is kept in this browser.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { adminApi } from "../../api/admin";
import type { AdminCase } from "../../api/types";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";
import { CASE_COUNT } from "../../lib/app";
import { shortDate } from "../../lib/format";
import { FramedPhoto } from "../../components/FramedPhoto";
import { ProgressBar } from "../../components/ProgressBar";
import { CENTERED } from "../../lib/frame";
import { caseContents, isEmptyCase } from "../../lib/status";
import { CaseGrid } from "./CaseGrid";
import { HeldGift } from "./HeldGift";
import { StatusBadge } from "./StatusBadge";
import { type GiftDrag, useGiftDrag } from "./useGiftDrag";
import { usePageTitle } from "../../hooks/usePageTitle";

const FILTERS = {
  all: { keep: () => true },
  todo: { keep: (c: AdminCase) => c.status !== "open" },
  open: { keep: (c: AdminCase) => c.status === "open" },
} as const;

type Filter = keyof typeof FILTERS;

const VIEWS = ["grid", "list"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = "quarante.admin.view";

const savedView = (): View => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid");

export function CaseList() {
  const { t } = useTranslation("admin");
  usePageTitle(t("cases.title"));
  const { data: cases, setData, error } = useLoad(adminApi.cases, []);
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>(savedView);
  const pickView = (v: View) => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const { busy, flash, run } = useAction();
  const drag = useGiftDrag(cases ?? [], async (from, to) => {
    const done = t(isEmptyCase(to) ? "move.moved" : "move.swapped", { from: from.n, to: to.n });
    const next = await run(() => adminApi.swapGifts(from.n, to.n), done);
    if (next) setData(next);
  });

  const opened = cases?.filter(FILTERS.open.keep).length ?? 0;
  const shown = cases?.filter(FILTERS[filter].keep) ?? [];

  return (
    <>
      <section className="card">
        <h2>{t("cases.heading", { opened, total: cases?.length ?? CASE_COUNT })}</h2>
        <div className="case-bar">
          <div className="chips" role="group" aria-label={t("cases.filter")}>
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {t(`cases.filters.${f}`)}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label={t("cases.display")}>
            {VIEWS.map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={view === v} onClick={() => pickView(v)}>
                {t(`cases.views.${v}`)}
              </button>
            ))}
          </div>
        </div>
        <p className="help drag-help">{t("move.dragHelp")}</p>
        {busy && <ProgressBar label={t("move.moving")} />}
        <Flash flash={flash ?? (error && { ok: false, text: error.message })} />
        {view === "grid" ? (
          <CaseGrid cases={cases ?? []} keep={FILTERS[filter].keep} drag={drag} />
        ) : (
          <ul className="case-rows">
            {shown.map((c) => (
              <li key={c.n}>
                <CaseRow c={c} drag={drag} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <HeldGift held={drag.held} />
    </>
  );
}

function CaseRow({ c, drag }: { c: AdminCase; drag: GiftDrag }) {
  const { t } = useTranslation("admin");
  const held = caseContents(c);
  return (
    <Link to={`/admin/cases/${c.n}`} className={drag.className(c).trim() || undefined} {...drag.bind(c)}>
      <span className={"seal" + (c.active ? "" : " off")}>{c.n}</span>
      <span className="what">
        <span className={"title" + (c.title ? "" : " empty")}>{c.title || t("shared.untitled")}</span>
        <span className="date">
          {c.date ? shortDate(c.date, true) : t("shared.undated")}
          {held && ` · ${held}`}
        </span>
        <StatusBadge c={c} />
      </span>
      {c.photo && <FramedPhoto src={c.photo} crop={c.photoCrop ?? CENTERED} className="row-photo" />}
    </Link>
  );
}
