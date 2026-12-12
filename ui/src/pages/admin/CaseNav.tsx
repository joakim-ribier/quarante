// Previous and next case.

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Chevron } from "../../components/icons";
import { CASE_COUNT } from "../../lib/app";

export function CaseNav({ n }: { n: number }) {
  const { t } = useTranslation("admin");
  const prev = n > 1 ? n - 1 : null;
  const next = n < CASE_COUNT ? n + 1 : null;
  return (
    <nav className="btns case-nav-admin" aria-label={t("nav.label")}>
      <CaseLink to={prev} dir="left" />
      <CaseLink to={next} dir="right" />
    </nav>
  );
}

function CaseLink({ to, dir }: { to: number | null; dir: "left" | "right" }) {
  const { t } = useTranslation("admin");
  if (to === null) return <span />;
  return (
    <Link className="btn light" to={`/admin/cases/${to}`} aria-label={t("shared.caseN", { n: to })}>
      {dir === "left" && <Chevron dir="left" />}
      {to}
      {dir === "right" && <Chevron dir="right" />}
    </Link>
  );
}
