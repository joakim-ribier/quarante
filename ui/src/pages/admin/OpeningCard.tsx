// Whether the visitor can open the case: activate it, take it back, or
// forget a test opening. And the preview.

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { adminApi } from "../../api/admin";
import type { AdminCase, CaseInput } from "../../api/types";
import { dayAndTime, hourOf, shortDate } from "../../lib/format";
import type { CaseActions } from "./CaseEdit";
import { ConfirmDialog } from "./ConfirmDialog";

interface Props {
  c: AdminCase;
  form: CaseInput;
  isDirty: boolean;
  actions: CaseActions;
}

export function OpeningCard({ c, form, isDirty, actions }: Props) {
  const { t } = useTranslation("admin");
  // Next to each state's own button, on one row.
  const preview = (
    <Link className="btn light" to={`/admin/cases/${c.n}/apercu`}>
      {t("shared.preview")}
    </Link>
  );
  return (
    <section className="card">
      <h2>{t("opening.heading")}</h2>
      {c.notifiedAt && <p className="help">{t("opening.notified", { date: dayAndTime(c.notifiedAt) })}</p>}
      {c.status === "open" ? (
        <Opened c={c} actions={actions} preview={preview} />
      ) : c.active ? (
        <Active c={c} actions={actions} preview={preview} />
      ) : (
        <Inactive c={c} form={form} isDirty={isDirty} actions={actions} preview={preview} />
      )}
    </section>
  );
}

interface StateProps {
  c: AdminCase;
  actions: CaseActions;
  preview: ReactNode;
}

function Opened({ c, actions, preview }: StateProps) {
  const { t } = useTranslation("admin");
  const [isAsking, setAsking] = useState(false);
  const date = c.openedAt ? dayAndTime(c.openedAt) : "";
  return (
    <>
      <p className="help">{t("opening.openedOn", { date })}</p>
      <div className="btns">
        <button type="button" className="btn danger" disabled={actions.busy} onClick={() => setAsking(true)}>
          {t("opening.forget")}
        </button>
        {preview}
      </div>
      {isAsking && (
        <ConfirmDialog
          title={t("opening.forgetTitle", { n: c.n })}
          action={t("opening.forgetAction")}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            void actions.apply(() => adminApi.forgetOpening(c.n), t("opening.forgotten"));
          }}
        >
          <p>{t("opening.forgetWarning", { date })}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Active({ c, actions, preview }: StateProps) {
  const { t } = useTranslation("admin");
  const date = shortDate(c.date, true);
  return (
    <>
      <p className="help">
        {c.status === "ready"
          ? t("opening.readyNow")
          : c.opensAt
            ? t("opening.opensOnAt", { date, time: hourOf(c.opensAt) })
            : t("opening.opensOn", { date })}
      </p>
      <div className="btns">
        <button
          type="button"
          className="btn danger"
          disabled={actions.busy}
          onClick={() => actions.apply(() => adminApi.deactivate(c.n), t("opening.deactivated"))}
        >
          {t("opening.deactivate")}
        </button>
        {preview}
      </div>
    </>
  );
}

/** The words' key of why the case cannot be activated yet, or of what
 *  activating does. */
function activationHelp(form: CaseInput) {
  if (!form.title.trim()) return "opening.needTitle";
  if (!form.date) return "opening.needDate";
  return "opening.canActivate";
}

function Inactive({ c, form, isDirty, actions, preview }: Props & { preview: ReactNode }) {
  const { t } = useTranslation("admin");
  const canActivate = form.title.trim() !== "" && form.date !== "";
  // Unsaved changes are saved first: activation checks what is stored.
  const activate = () =>
    actions.apply(async () => {
      if (isDirty) await adminApi.saveCase(c.n, form);
      return adminApi.activate(c.n);
    }, t("opening.activated"));

  return (
    <>
      <p className="help">{t(activationHelp(form))}</p>
      <div className="btns">
        <button type="button" className="btn go" disabled={actions.busy || !canActivate} onClick={activate}>
          {t("opening.activate")}
        </button>
        {preview}
      </div>
    </>
  );
}
