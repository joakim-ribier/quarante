// Her mails of one case, sent to her again on demand: the reminder once the
// case can be opened, her souvenir once she made it. Nothing else changes:
// the reminder stays recorded as sent, the souvenir as made.

import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { AdminCase } from "../../api/types";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { isLastCase } from "../../lib/app";

export function MailsCard({ c }: { c: AdminCase }) {
  const { t } = useTranslation("admin");
  const { busy, flash, run } = useAction();
  const canRemind = c.state !== "locked";
  const hasSouvenir = !!c.reply?.souvenir;

  return (
    <section className="card">
      <h2>{t("mails.heading")}</h2>
      <p className="help">{t("mails.help", { reminder: isLastCase(c.n) ? t("mails.reminderLast") : t("mails.reminderOf", { n: c.n }) })}</p>
      <div className="btns">
        <button
          type="button"
          className="btn light"
          disabled={busy || !canRemind}
          onClick={() => run(() => adminApi.resendReminder(c.n), t("mails.reminderResent"))}
        >
          {t("mails.resendReminder")}
        </button>
        <button
          type="button"
          className="btn light"
          disabled={busy || !hasSouvenir}
          onClick={() => run(() => adminApi.resendSouvenir(c.n), t("mails.souvenirResent"))}
        >
          {t("mails.resendSouvenir")}
        </button>
      </div>
      <Flash flash={flash} />
    </section>
  );
}
