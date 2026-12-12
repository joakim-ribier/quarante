import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copyright } from "../../components/Copyright";
import { adminApi } from "../../api/admin";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { AppTitle } from "../../components/AppTitle";
import { PageStyle } from "../../components/decor/PageStyle";
import { Underline } from "../../components/icons";
import { Workbench } from "../../components/decor/Workbench";
import { usePageTitle } from "../../hooks/usePageTitle";

/** The way in: her notebook's title, and the password on a post-it, drawn
 *  as her pages are (the admin's own pages are not), among the tools of
 *  whoever wraps the gifts. */
export function Login({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation("admin");
  usePageTitle(t("login.title"));
  const [password, setPassword] = useState("");
  const { busy, flash, run } = useAction();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await adminApi.login(password);
      return true;
    });
    if (ok) onDone();
  };

  return (
    <main className="page login">
      <PageStyle />
      <div className="login-sheet">
        <Workbench />
        <AppTitle />
        <Underline />
        <p className="login-note">{t("login.note")}</p>
        <form className="postit login-postit" onSubmit={submit}>
          <span className="tape" aria-hidden="true" />
          <label className="field">
            <span>{t("login.password")}</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
            />
          </label>
          <Flash flash={flash} />
          <button className="btn" disabled={busy}>
            {t("login.enter")}
          </button>
        </form>
      </div>
      <Copyright />
    </main>
  );
}
