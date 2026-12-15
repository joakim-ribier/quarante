// Intercaling a case: this case and the next ones move one case on, whole,
// up to the next empty case, which frees this one for a new gift.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { AdminCase, CaseInput } from "../../api/types";
import { ProgressBar } from "../../components/ProgressBar";
import { planInsert } from "../../lib/insert";
import type { CaseActions } from "./CaseEdit";
import { InsertDialog, useInsertBlock } from "./InsertDialog";

interface Props {
  c: AdminCase;
  form: CaseInput;
  isDirty: boolean;
  actions: CaseActions;
  /** Every case: up to where they move. */
  cases: AdminCase[];
}

export function InsertCard({ c, form, isDirty, actions, cases }: Props) {
  const { t } = useTranslation("admin");
  const [isAsking, setAsking] = useState(false);
  // Its own, not actions.busy: the page's other actions have their own wheel.
  const [isMoving, setMoving] = useState(false);
  const plan = planInsert(cases, c.n);
  const blocked = useInsertBlock()(plan);

  // The case stays, emptied for the new gift; unsaved changes leave with the old one.
  const insert = async () => {
    setAsking(false);
    setMoving(true);
    await actions.apply(
      async () => {
        if (isDirty) await adminApi.saveCase(c.n, form);
        const after = await adminApi.insertCase(c.n);
        return after.find((o) => o.n === c.n) ?? c;
      },
      t("insert.done", { n: c.n }),
    );
    setMoving(false);
  };

  return (
    <section className="card move-card">
      <h2>{t("insert.heading")}</h2>
      <p className="help">{blocked ?? t("insert.help")}</p>
      <div className="btns">
        <button type="button" className="btn light" disabled={actions.busy || blocked !== null} onClick={() => setAsking(true)}>
          {t("insert.heading")}
        </button>
      </div>
      {isMoving && <ProgressBar label={t("insert.moving")} />}
      {isAsking && "last" in plan && (
        <InsertDialog n={c.n} last={plan.last} cases={cases} onConfirm={() => void insert()} onCancel={() => setAsking(false)} />
      )}
    </section>
  );
}
