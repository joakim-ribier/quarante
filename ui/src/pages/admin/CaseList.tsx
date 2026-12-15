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
import { planInsert } from "../../lib/insert";
import { caseContents, isEmptyCase } from "../../lib/status";
import { CaseGrid } from "./CaseGrid";
import { HeldGift } from "./HeldGift";
import { InsertDialog, useInsertBlock } from "./InsertDialog";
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

  const { busy, flash, run, show } = useAction();
  // What the bar says while the server works: a move or an insert.
  const [working, setWorking] = useState("");
  const change = async (label: string, call: () => Promise<AdminCase[]>, done: string) => {
    setWorking(label);
    const next = await run(call, done);
    if (next) setData(next);
    return next !== undefined;
  };
  const drag = useGiftDrag(cases ?? [], async (from, to) => {
    const done = t(isEmptyCase(to) ? "move.moved" : "move.swapped", { from: from.n, to: to.n });
    await change(t("move.moving"), () => adminApi.swapGifts(from.n, to.n), done);
  });

  // Intercaling: a click on a case asks to free it, instead of opening it.
  const [isInserting, setInserting] = useState(false);
  const [asked, setAsked] = useState<{ n: number; last: number } | null>(null);
  const blockOf = useInsertBlock();
  const insertPick: GiftDrag = {
    held: null,
    bind: (c) => ({
      "data-drop": c.n,
      onClick: (e: React.MouseEvent) => {
        e.preventDefault();
        const plan = planInsert(cases ?? [], c.n);
        if ("last" in plan) setAsked({ n: c.n, last: plan.last });
        else show({ ok: false, text: blockOf(plan) ?? "" });
      },
    }),
    className: (c) => ("last" in planInsert(cases ?? [], c.n) ? " can-insert" : " fixed"),
  };
  const insert = async (n: number) => {
    setAsked(null);
    const isDone = await change(t("insert.moving"), () => adminApi.insertCase(n), t("insert.done", { n }));
    if (isDone) setInserting(false);
  };
  const pick = isInserting ? insertPick : drag;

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
          <div className="chips">
            <button
              type="button"
              className="chip"
              aria-pressed={isInserting}
              onClick={() => {
                setInserting(!isInserting);
                show(null);
              }}
            >
              {t("insert.mode")}
            </button>
          </div>
        </div>
        {isInserting ? <p className="help insert-pick">{t("insert.pick")}</p> : <p className="help drag-help">{t("move.dragHelp")}</p>}
        {busy && <ProgressBar label={working} />}
        <Flash flash={flash ?? (error && { ok: false, text: error.message })} />
        {view === "grid" ? (
          <CaseGrid cases={cases ?? []} keep={FILTERS[filter].keep} drag={pick} />
        ) : (
          <ul className="case-rows">
            {shown.map((c) => (
              <li key={c.n}>
                <CaseRow c={c} drag={pick} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <HeldGift held={drag.held} />
      {asked && (
        <InsertDialog
          n={asked.n}
          last={asked.last}
          cases={cases ?? []}
          onConfirm={() => void insert(asked.n)}
          onCancel={() => setAsked(null)}
        />
      )}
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
