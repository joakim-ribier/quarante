// The address her mails go to, in the settings' form; apart, the sender's
// name they show, and test mails to see them arrive at another one.

import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { MailSettings } from "../../api/types";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { captureInputOf, drawCase, startingBeside, toJpeg } from "../../lib/capture";
import { shownTheme } from "../../lib/theme";

interface Props {
  mail: MailSettings;
  /** The address as typed, saved with the form. */
  draft: string;
  onChange: (to: string) => void;
}

export function MailField({ mail, draft, onChange }: Props) {
  const { t } = useTranslation("admin");
  return (
    <div className="field">
      <span>{t("mail.address")}</span>
      <input
        type="email"
        aria-label={t("mail.address")}
        value={draft}
        maxLength={254}
        autoComplete="off"
        placeholder={t("mail.addressPlaceholder")}
        onChange={(e) => onChange(e.target.value)}
      />
      <small className="help">{t(mail.canSend ? "mail.addressHelp" : "mail.noMail")}</small>
    </div>
  );
}

/** The sender's name her mails show, saved on its own. */
export function SenderName({ mail, onSaved }: { mail: MailSettings; onSaved: (mail: MailSettings) => void }) {
  const { t } = useTranslation("admin");
  const [from, setFrom] = useState(mail.from);
  const { busy, flash, run } = useAction();
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const saved = await run(() => adminApi.saveMailFrom(from), t("mail.senderSaved"));
    if (!saved) return;
    setFrom(saved.from);
    onSaved(saved);
  };

  return (
    <form className="field" onSubmit={save}>
      <span>{t("mail.sender")}</span>
      <input value={from} maxLength={60} aria-label={t("mail.sender")} onChange={(e) => setFrom(e.target.value)} />
      <small className="help">{t("mail.senderHelp")}</small>
      <div className="btns">
        <button className="btn" disabled={busy || from === mail.from}>
          {t("shared.save")}
        </button>
      </div>
      <Flash flash={flash} />
    </form>
  );
}

/** Her two mails, marked as tests, sent to an address typed here, not hers. */
export function TestMails() {
  const { t } = useTranslation("admin");
  const [to, setTo] = useState("");
  const { busy, flash, run } = useAction();
  const canTest = !busy && to.includes("@");
  const testReminder = () => run(() => adminApi.testMail(to), t("mail.testReminderSent", { to }));
  const testSouvenir = () => run(async () => adminApi.testSouvenir(to, await drawSouvenir()), t("mail.testSouvenirSent", { to }));

  return (
    <div className="field">
      <span>{t("mail.testAddress")}</span>
      <input
        type="email"
        aria-label={t("mail.testAddress")}
        value={to}
        maxLength={254}
        placeholder={t("mail.testPlaceholder")}
        onChange={(e) => setTo(e.target.value)}
      />
      <div className="btns">
        <button type="button" className="btn light small" disabled={!canTest} onClick={testReminder}>
          {t("mail.testReminder")}
        </button>
        <button type="button" className="btn light small" disabled={!canTest} onClick={testSouvenir}>
          {t("mail.testSouvenir")}
        </button>
      </div>
      <small className="help">{t("mail.testHelp")}</small>
      <Flash flash={flash} />
    </div>
  );
}

/** Her souvenir of case 1 as she would make it now: drawn as hers is, in
 *  the theme shown. */
async function drawSouvenir(): Promise<Blob> {
  const [c, people, { memories }] = await Promise.all([adminApi.case(1), adminApi.settings(), adminApi.calendar()]);
  const input = captureInputOf(c, people, startingBeside(c, memories, people.lang), c.reply?.word ?? "");
  const { canvas } = await drawCase(input, shownTheme());
  return toJpeg(canvas);
}
