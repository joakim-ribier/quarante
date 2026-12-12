// Emptying a case as it was at the start: gift, date, photo (its file too),
// activation and opening. Asked by typing a word: it cannot be undone.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { AdminCase } from "../../api/types";
import type { CaseActions } from "./CaseEdit";
import { ConfirmDialog } from "./ConfirmDialog";

export function ResetCard({ c, actions }: { c: AdminCase; actions: CaseActions }) {
  const { t } = useTranslation("admin");
  const [isAsking, setAsking] = useState(false);

  return (
    <section className="card">
      <h2>{t("reset.heading")}</h2>
      <p className="help">{t("reset.help")}</p>
      <div className="btns">
        <button type="button" className="btn danger" disabled={actions.busy} onClick={() => setAsking(true)}>
          {t("reset.heading")}
        </button>
      </div>
      {isAsking && (
        <ConfirmDialog
          title={t("reset.confirmTitle", { n: c.n })}
          word={t("reset.word")}
          action={t("reset.heading")}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            void actions.apply(() => adminApi.resetCase(c.n), t("reset.done"));
          }}
        >
          <p>
            {t("reset.warning")}
            {c.status === "open" && ` ${t("reset.alreadyOpen")}`}
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
