// The visitor's secret link, to copy into a text message or to open her
// calendar; and, should it leak, a new one in its place.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import { Flash } from "../../components/Flash";
import { useAction } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";

export function VisitorLink() {
  const { t } = useTranslation("admin");
  const { data, setData } = useLoad(adminApi.link, []);
  const { busy, flash, run } = useAction();
  const [isCopied, setCopied] = useState(false);
  // "Changer le lien" asks once more: the old link stops working.
  const [isRenewing, setRenewing] = useState(false);
  const url = data?.url ?? "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (http, old browser): let the admin copy it by hand.
      window.prompt(t("link.copyByHand"), url);
    }
  };

  const renew = async () => {
    const fresh = await run(adminApi.renewLink, t("link.renewed"));
    setRenewing(false);
    if (fresh) setData(fresh);
  };

  return (
    <section className="card">
      <h2>{t("link.heading")}</h2>
      <p className="help">{t("link.help")}</p>
      {isRenewing && <p className="help">{t("link.renewWarning")}</p>}
      <div className="btns">
        {isRenewing ? (
          <>
            <button type="button" className="btn danger small" disabled={busy} onClick={renew}>
              {t("link.confirmRenew")}
            </button>
            <button type="button" className="btn light small" onClick={() => setRenewing(false)}>
              {t("link.keep")}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn small" onClick={copy} disabled={!url}>
              {t(isCopied ? "link.copied" : "link.copy")}
            </button>
            {/* Her calendar, as she sees it: the link logs this browser in as her. */}
            <a className={"btn light small" + (url ? "" : " disabled")} href={url || undefined} target="_blank" rel="noopener">
              {t("link.open")}
            </a>
            <button type="button" className="btn light small" disabled={!url} onClick={() => setRenewing(true)}>
              {t("link.renew")}
            </button>
          </>
        )}
      </div>
      <Flash flash={flash} />
    </section>
  );
}
