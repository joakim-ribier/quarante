// Moving a case's gift to another one, as dragging it in the grid does: for a
// phone and a keyboard, which do not drag.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { adminApi } from "../../api/admin";
import type { AdminCase, CaseInput } from "../../api/types";
import { ProgressBar } from "../../components/ProgressBar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { isEmptyCase } from "../../lib/status";
import type { CaseActions } from "./CaseEdit";

interface Props {
  c: AdminCase;
  form: CaseInput;
  isDirty: boolean;
  actions: CaseActions;
  /** Every case: where the gift may go. */
  cases: AdminCase[];
}

export function MoveCard({ c, form, isDirty, actions, cases }: Props) {
  const { t } = useTranslation("admin");
  const navigate = useNavigate();
  const [to, setTo] = useState("");
  // Its own, not actions.busy: the page's other actions have their own wheel.
  const [moving, setMoving] = useState(false);

  // Unsaved changes leave with the gift; the page follows it.
  const move = async () => {
    setMoving(true);
    const isDone = await actions.apply(
      async () => {
        if (isDirty) await adminApi.saveCase(c.n, form);
        const after = await adminApi.swapGifts(c.n, Number(to));
        return after.find((o) => o.n === c.n) ?? c;
      },
      t("move.arrived", { n: to }),
    );
    setMoving(false);
    if (isDone) void navigate(`/admin/cases/${to}`);
  };

  return (
    <section className="card move-card">
      <h2>{t("move.heading")}</h2>
      <p className="help">{c.active ? t("move.activeHelp") : t("move.help")}</p>
      {!c.active && (
        <div className="btns move-row">
          <Select value={to} onValueChange={setTo}>
            <SelectTrigger aria-label={t("move.to")} className="move-to">
              <span className="move-to-value">
                <SelectValue placeholder={t("move.to")} />
              </span>
            </SelectTrigger>
            <SelectContent>
              {cases
                .filter((o) => o.n !== c.n)
                .map((o) => (
                  <SelectItem key={o.n} value={String(o.n)} disabled={o.active}>
                    {o.n} · {o.title || t(isEmptyCase(o) ? "grid.empty" : "shared.untitled")}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <button type="button" className="btn" disabled={actions.busy || !to} onClick={() => void move()}>
            {t("move.action")}
          </button>
        </div>
      )}
      {moving && <ProgressBar label={t("move.moving")} />}
    </section>
  );
}
