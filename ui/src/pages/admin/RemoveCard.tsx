// Removing an empty case: the next ones move one case back, whole, up to the
// next empty case, which is left empty in their place.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { AdminCase } from "../../api/types";
import { ProgressBar } from "../../components/ProgressBar";
import { planRemove } from "../../lib/remove";
import type { CaseActions } from "./CaseEdit";
import { RemoveDialog, useRemoveBlock } from "./RemoveDialog";

interface Props {
  c: AdminCase;
  /** Something typed and not saved: the case would not be empty. */
  isDirty: boolean;
  actions: CaseActions;
  /** Every case: up to where they move. */
  cases: AdminCase[];
}

export function RemoveCard({ c, isDirty, actions, cases }: Props) {
  const { t } = useTranslation("admin");
  const [isAsking, setAsking] = useState(false);
  // Its own, not actions.busy: the page's other actions have their own wheel.
  const [isMoving, setMoving] = useState(false);
  const plan = planRemove(cases, c.n);
  const blockOf = useRemoveBlock();
  const blocked = isDirty ? t("remove.typed") : blockOf(plan);

  // The page stays on this number, now holding the next gift.
  const remove = async () => {
    setAsking(false);
    setMoving(true);
    await actions.apply(
      async () => {
        const after = await adminApi.removeCase(c.n);
        return after.find((o) => o.n === c.n) ?? c;
      },
      t("remove.done", { n: c.n }),
    );
    setMoving(false);
  };

  return (
    <section className="card move-card">
      <h2>{t("remove.heading")}</h2>
      <p className="help">{blocked ?? t("remove.help")}</p>
      <div className="btns">
        <button type="button" className="btn light" disabled={actions.busy || blocked !== null} onClick={() => setAsking(true)}>
          {t("remove.heading")}
        </button>
      </div>
      {isMoving && <ProgressBar label={t("remove.moving")} />}
      {isAsking && "last" in plan && (
        <RemoveDialog n={c.n} last={plan.last} cases={cases} onConfirm={() => void remove()} onCancel={() => setAsking(false)} />
      )}
    </section>
  );
}
