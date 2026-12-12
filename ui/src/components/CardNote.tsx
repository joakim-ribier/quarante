// A card while its content loads, or the reason it did not, with a way to
// try again: in place, the rest of the page staying where it is.

import { useTranslation } from "react-i18next";
import type { ApiError } from "../api/http";

export function CardNote({ error, onRetry }: { error: ApiError | null; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="card" aria-busy={!error}>
      {error ? (
        <>
          <p className="msg error">{error.message}</p>
          <div className="btns">
            <button type="button" className="btn light" onClick={onRetry}>
              {t("retry")}
            </button>
          </div>
        </>
      ) : (
        <p className="help">{t("wait")}</p>
      )}
    </section>
  );
}
