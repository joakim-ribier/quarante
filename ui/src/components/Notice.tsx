import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ApiError } from "../api/http";

/** A full-page message: loading, a bad link, an error. */
export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="page notice" aria-live="polite">
      <span className="hand">{title}</span>
      {children}
    </main>
  );
}

export function Loading() {
  return <Notice title="…" />;
}

/** A page that could not load, with a way to try again. */
export function Failure({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <Notice title={t("oops")}>
      <p>{error.message}</p>
      {onRetry && (
        <button type="button" className="big-btn notice-retry" onClick={onRetry}>
          {t("retry")}
        </button>
      )}
    </Notice>
  );
}
