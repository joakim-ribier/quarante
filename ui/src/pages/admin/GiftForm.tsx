// The gift in a case: title, message, type, and when it opens.

import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { AdminCase, CaseInput } from "../../api/types";
import { useLoad } from "../../hooks/useLoad";
import { shortDate } from "../../lib/format";
import type { CaseActions } from "./CaseEdit";
import { DateField } from "./DateField";
import { EmojiField } from "./EmojiField";
import { TimeField } from "./TimeField";

/** Types offered in one tap; any other can be typed. */
const KINDS = ["now", "voucher", "later"] as const;

interface Props {
  c: AdminCase;
  form: CaseInput;
  onChange: (form: CaseInput) => void;
  isDirty: boolean;
  actions: CaseActions;
  /** Every case: their days, on the calendar. */
  cases: AdminCase[];
}

export function GiftForm({ c, form, onChange, isDirty, actions, cases }: Props) {
  const { t } = useTranslation("admin");
  // For the hour the cases share.
  const { data: settings } = useLoad(adminApi.settings, []);
  const set = (patch: Partial<CaseInput>) => onChange({ ...form, ...patch });
  // The other cases of a day, by their numbers: "n° 4".
  const casesOn = (day: string) => {
    const numbers = cases.filter((o) => o.n !== c.n && o.date === day).map((o) => o.n);
    return numbers.length ? t("gift.onDay", { numbers: numbers.join(", ") }) : undefined;
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    void actions.apply(() => adminApi.saveCase(c.n, form), t("shared.saved"));
  };

  return (
    <form className="card" onSubmit={save}>
      <h2>{t("gift.heading")}</h2>
      <EmojiField
        label={t("shared.title")}
        value={form.title}
        maxLength={80}
        placeholder={t("gift.titlePlaceholder")}
        onChange={(title) => set({ title })}
      />
      <EmojiField label={t("gift.message")} value={form.message} maxLength={2000} isMultiline onChange={(message) => set({ message })} />
      <div className="field">
        <span>{t("gift.kind")}</span>
        <div className="chips">
          {KINDS.map((id) => {
            const k = t(`gift.kinds.${id}`);
            return (
              <button key={id} type="button" className="chip" aria-pressed={form.kind === k} onClick={() => set({ kind: k })}>
                {k}
              </button>
            );
          })}
        </div>
        <input
          aria-label={t("gift.kindFree")}
          placeholder={t("gift.kindPlaceholder")}
          value={form.kind}
          maxLength={80}
          onChange={(e) => set({ kind: e.target.value })}
        />
      </div>
      <div className="field">
        <span>{t("gift.opens")}</span>
        <div className="when">
          <DateField
            label={t("gift.opens")}
            value={form.date}
            onChange={(date) => set({ date })}
            none={c.active ? undefined : t("shared.undated")}
            markOf={casesOn}
          />
          <span className="at">{t("gift.at")}</span>
          <TimeField
            value={form.time}
            onChange={(time) => set({ time })}
            none={t("gift.commonTime", { time: settings?.openTime ?? "…" })}
          />
        </div>
        <small className="help">{t("gift.timeHelp")}</small>
      </div>
      <div className="field">
        <span>{t("gift.giftDay")}</span>
        <div className="when">
          <DateField
            label={t("gift.giftDay")}
            value={form.giftDay}
            onChange={(giftDay) => set({ giftDay })}
            none={t("gift.giftDayNone")}
            placeholder={form.date ? t("gift.giftDayOfCase", { date: shortDate(form.date) }) : t("gift.giftDayNone")}
            month={form.date}
          />
        </div>
        <small className="help">{t("gift.giftDayHelp")}</small>
      </div>
      <div className="btns">
        <button className="btn" disabled={actions.busy || !isDirty}>
          {t("shared.save")}
        </button>
      </div>
    </form>
  );
}
