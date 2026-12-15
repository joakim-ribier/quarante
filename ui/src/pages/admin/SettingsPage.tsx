// General settings, in tabs by what they are about: her (her address and
// language too), the sender, the calendar, her mails' sender and tests, the
// collage's photos, the originals. The form's tabs
// share one draft, saved whole.

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, NavLink, useParams } from "react-router";
import { adminApi } from "../../api/admin";
import type { Background, Settings } from "../../api/types";
import { CardNote } from "../../components/CardNote";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";
import { LANGS } from "../../i18n";
import { DEFAULT_START_DATE } from "../../lib/app";
import { shortDate } from "../../lib/format";
import { setAccent } from "../../lib/theme";
import { EmojiField } from "./EmojiField";
import { MailField, SenderName, TestMails } from "./MailField";
import { MemoriesCard } from "./MemoriesCard";
import { OriginalsCard } from "./OriginalsCard";
import { DateField } from "./DateField";
import { TimeField } from "./TimeField";
import { usePageTitle } from "../../hooks/usePageTitle";

type TextKey = "recipient" | "sender" | "subtitle" | "note" | "signature" | "initials";

/** The text settings' length limits, the server's (gift/validate.go). */
const TEXT_MAX: Record<TextKey, number> = {
  recipient: 40,
  sender: 40,
  subtitle: 200,
  note: 160,
  signature: 80,
  initials: 3,
};

/** The tabs, by their address: /admin/reglages/<id>; any other leads to
 *  the first. */
const SECTIONS = ["elle", "toi", "calendrier", "mails", "souvenirs", "originaux"] as const;

type SectionId = (typeof SECTIONS)[number];

const isSection = (id: string | undefined): id is SectionId => SECTIONS.some((s) => s === id);

const BACKGROUNDS: Background[] = ["paper", "collage"];

export function SettingsPage() {
  const { t } = useTranslation("admin");
  usePageTitle(t("settings.title"));
  const { section } = useParams();
  const { data: s, setData, error, reload } = useLoad(adminApi.settings, []);
  // The reminders' address, kept apart from the settings (the visitor's
  // page carries those): its own draft, saved with them.
  const { data: mail, setData: setMail } = useLoad(adminApi.mail, []);
  const [mailTo, setMailTo] = useState<string | null>(null);
  const { busy, flash, run } = useAction();

  if (!isSection(section)) return <Navigate to={`/admin/reglages/${SECTIONS[0]}`} replace />;
  const set = (patch: Partial<Settings>) => s && setData({ ...s, ...patch });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!s) return;
    const saved = await run(async () => {
      const settings = await adminApi.saveSettings(s);
      const reminders = mail && mailTo !== null && mailTo !== mail.to ? await adminApi.saveMail(mailTo) : mail;
      return { settings, reminders };
    }, t("shared.saved"));
    if (!saved) return;
    setData(saved.settings);
    setAccent(saved.settings.accent);
    if (saved.reminders) setMail(saved.reminders);
    setMailTo(null);
  };
  const mailField = mail && <MailField mail={mail} draft={mailTo ?? mail.to} onChange={setMailTo} />;

  return (
    <>
      <nav className="chips settings-tabs" aria-label={t("top.settings")}>
        {SECTIONS.map((id) => (
          <NavLink key={id} to={`/admin/reglages/${id}`} className="chip">
            {t(`settings.tabs.${id}`)}
          </NavLink>
        ))}
      </nav>
      <Flash flash={flash} />
      {section === "souvenirs" ? (
        <MemoriesCard />
      ) : section === "originaux" ? (
        <OriginalsCard />
      ) : section === "mails" ? (
        <section className="card">
          <h2>{t("settings.tabs.mails")}</h2>
          {mail &&
            (mail.canSend ? (
              <>
                <SenderName mail={mail} onSaved={setMail} />
                <TestMails />
              </>
            ) : (
              <p className="help">{t("mail.noMail")}</p>
            ))}
        </section>
      ) : !s ? (
        // Loading in place: the bar and the tabs stay where they are.
        <CardNote error={error} onRetry={reload} />
      ) : (
        <form className="card" onSubmit={submit}>
          {section === "elle" ? (
            <HerFields s={s} set={set} mailField={mailField} />
          ) : section === "toi" ? (
            <SenderFields s={s} set={set} />
          ) : (
            <CalendarFields s={s} set={set} />
          )}
          <div className="btns">
            <button className="btn" disabled={busy}>
              {t("shared.save")}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

interface FieldsProps {
  s: Settings;
  set: (patch: Partial<Settings>) => void;
}

function HerFields({ s, set, mailField }: FieldsProps & { mailField: ReactNode }) {
  const { t } = useTranslation("admin");
  const langs = LANGS.map((value) => ({ value, label: t(`settings.langs.${value}`) }));
  return (
    <>
      <h2>{t("settings.tabs.elle")}</h2>
      <TextField k="recipient" s={s} set={set} />
      <div className="field">
        <span>{t("settings.birthday")}</span>
        <div className="when">
          <DateField label={t("settings.birthday")} value={s.startDate} onChange={(startDate) => set({ startDate })} />
        </div>
        {s.startDate === DEFAULT_START_DATE && (
          <small className="help">{t("settings.birthdayUnset", { date: shortDate(DEFAULT_START_DATE, true) })}</small>
        )}
      </div>
      <ChipsField label={t("settings.lang")} options={langs} value={s.lang} onChange={(lang) => set({ lang })}>
        {t("settings.langHelp")}
      </ChipsField>
      {mailField}
    </>
  );
}

function SenderFields({ s, set }: FieldsProps) {
  const { t } = useTranslation("admin");
  return (
    <>
      <h2>{t("settings.tabs.toi")}</h2>
      <TextField k="sender" s={s} set={set} />
      <TextField k="signature" s={s} set={set} />
      <TextField k="initials" s={s} set={set} />
    </>
  );
}

function CalendarFields({ s, set }: FieldsProps) {
  const { t } = useTranslation("admin");
  const emptyHelp = useEmptyHelp();
  const backgrounds = BACKGROUNDS.map((value) => ({ value, label: t(`settings.backgrounds.${value}`) }));
  return (
    <>
      <h2>{t("settings.tabs.calendrier")}</h2>
      <EmojiField
        label={t("settings.texts.subtitle")}
        value={s.subtitle}
        maxLength={TEXT_MAX.subtitle}
        help={emptyHelp("subtitle", s.subtitle) ?? undefined}
        onChange={(subtitle) => set({ subtitle })}
      />
      <EmojiField
        label={t("settings.texts.note")}
        value={s.note}
        maxLength={TEXT_MAX.note}
        help={[t("settings.noteHelp"), emptyHelp("note", s.note)].filter(Boolean).join(" ")}
        placeholder={t("settings.notePlaceholder")}
        onChange={(note) => set({ note })}
      />
      <div className="field">
        <span>{t("settings.openTime")}</span>
        <div className="when">
          <TimeField value={s.openTime} onChange={(openTime) => set({ openTime })} />
        </div>
        <small className="help">{t("settings.openTimeHelp")}</small>
      </div>
      <label className="field">
        <span>{t("settings.accent")}</span>
        <input type="color" value={s.accent} onChange={(e) => set({ accent: e.target.value })} />
      </label>
      <ChipsField
        label={t("settings.background")}
        options={backgrounds}
        value={s.background}
        onChange={(background) => set({ background })}
      >
        {t("settings.backgroundHelp")}
      </ChipsField>
    </>
  );
}

/** One text setting, by its key. */
function TextField({ k, s, set }: FieldsProps & { k: TextKey }) {
  const { t } = useTranslation("admin");
  const emptyHelp = useEmptyHelp();
  const help = isShownEmpty(k) ? emptyHelp(k, s[k]) : null;
  const id = useId();
  // The help is beside the label, not in it: the field's name stays its own.
  return (
    <div className="field">
      <label htmlFor={id}>{t(`settings.texts.${k}`)}</label>
      <input id={id} value={s[k]} maxLength={TEXT_MAX[k]} onChange={(e) => set({ [k]: e.target.value })} />
      {help && <small className="help">{help}</small>}
    </div>
  );
}

/** Her calendar's texts that show their place while not written. */
const SHOWN_EMPTY = ["recipient", "subtitle", "note", "signature"] as const;
type ShownEmpty = (typeof SHOWN_EMPTY)[number];
const isShownEmpty = (k: TextKey): k is ShownEmpty => (SHOWN_EMPTY as readonly string[]).includes(k);

/** What she sees in its place while a text is empty; null once written. */
function useEmptyHelp() {
  const { t } = useTranslation("admin");
  return (k: ShownEmpty, value: string): string | null =>
    value.trim() ? null : t("settings.emptyHelp", { placeholder: t(`placeholders.${k}`, { ns: "visitor" }) });
}

interface ChipsFieldProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** The help under the choices. */
  children: ReactNode;
}

/** One choice among a few, as chips. */
function ChipsField<T extends string>({ label, options, value, onChange, children }: ChipsFieldProps<T>) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="chips" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" className="chip" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      <small className="help">{children}</small>
    </div>
  );
}
