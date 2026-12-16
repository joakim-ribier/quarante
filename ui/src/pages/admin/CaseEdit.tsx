// One case: its gift, its photo, the switch that makes it openable, and
// her mails of it.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { adminApi } from "../../api/admin";
import type { AdminCase, CaseInput } from "../../api/types";
import { Flash } from "../../components/Flash";
import { Chevron } from "../../components/icons";
import { useAction, type Flash as FlashMessage } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";
import { isEmptyCase } from "../../lib/status";
import { CaseNav } from "./CaseNav";
import { GiftForm } from "./GiftForm";
import { InsertCard } from "./InsertCard";
import { MailsCard } from "./MailsCard";
import { MoveCard } from "./MoveCard";
import { OpeningCard } from "./OpeningCard";
import { PhotoCard } from "./PhotoCard";
import { RemoveCard } from "./RemoveCard";
import { ReplyView } from "./ReplyView";
import { ResetCard } from "./ResetCard";
import { StatusBadge } from "./StatusBadge";
import { usePageTitle } from "../../hooks/usePageTitle";

const inputOf = (c: AdminCase): CaseInput => ({
  date: c.date,
  time: c.time,
  giftDay: c.giftDay ?? "",
  title: c.title,
  message: c.message,
  kind: c.kind,
});

/** What the cards below can do to the case. */
export interface CaseActions {
  busy: boolean;
  /** The last action's outcome: shown in a window too, over the page's. */
  flash: FlashMessage | null;
  /** Runs an API call that answers the case, then shows it and done;
   *  whether it went through. What is typed and not saved yet gives way to
   *  the case, unless keepsTyped: the call is not about it. */
  apply: (call: () => Promise<AdminCase>, done: string, keepsTyped?: boolean) => Promise<boolean>;
  /** Runs a call that leaves the case as it is; nothing when it failed. */
  read: <T>(call: () => Promise<T>) => Promise<T | undefined>;
}

export function CaseEdit() {
  const n = Number(useParams().n);
  const { t } = useTranslation("admin");
  usePageTitle(t("edit.title", { n }));
  const { data: c, setData, error } = useLoad(() => adminApi.case(n), [n]);
  // The others, read again as this one changes: their days, what they hold.
  const { data: cases } = useLoad(adminApi.cases, [c]);
  const [form, setForm] = useState<CaseInput | null>(null);
  const { busy, flash, run } = useAction();

  const keepsForm = useRef(false);
  useEffect(() => {
    if (c && !keepsForm.current) setForm(inputOf(c));
    keepsForm.current = false;
  }, [c]);

  if (!c || !form) {
    return (
      <>
        <Back />
        <Flash flash={error && { ok: false, text: error.message }} />
      </>
    );
  }

  const actions: CaseActions = {
    busy,
    flash,
    read: run,
    apply: async (call, done, keepsTyped = false) => {
      const next = await run(call, done);
      if (next) {
        keepsForm.current = keepsTyped;
        setData(next);
      }
      return next !== undefined;
    },
  };
  const isDirty = JSON.stringify(form) !== JSON.stringify(inputOf(c));

  return (
    <>
      <header className="admin-top case-head">
        <Back />
        <span className="brand">{t("shared.caseN", { n })}</span>
        <StatusBadge c={c} />
      </header>
      <Flash flash={flash} />

      {c.reply && <ReplyView reply={c.reply} />}
      <GiftForm c={c} form={form} onChange={setForm} isDirty={isDirty} actions={actions} cases={cases ?? []} />
      <PhotoCard c={c} actions={actions} />
      <OpeningCard c={c} form={form} isDirty={isDirty} actions={actions} />
      <MailsCard c={c} />
      <MoveCard c={c} form={form} isDirty={isDirty} actions={actions} cases={cases ?? []} />
      {isEmptyCase(c) ? (
        <RemoveCard c={c} isDirty={isDirty} actions={actions} cases={cases ?? []} />
      ) : (
        <InsertCard c={c} form={form} isDirty={isDirty} actions={actions} cases={cases ?? []} />
      )}
      <ResetCard c={c} actions={actions} />
      <CaseNav n={n} />
    </>
  );
}

function Back() {
  const { t } = useTranslation("admin");
  return (
    <Link to="/admin" className="btn light small back" aria-label={t("edit.back")}>
      <Chevron dir="left" /> {t("shared.cases")}
    </Link>
  );
}
