// The bar on top of the admin's main pages, and the secret link under it.

import { useTranslation } from "react-i18next";
import { NavLink, useMatch } from "react-router";
import { AppName } from "../../components/AppName";
import { Moon, Sun } from "../../components/icons";
import { useShownTheme } from "../../hooks/useShownTheme";
import { pickTheme } from "../../lib/theme";
import { useAdmin } from "./AdminShell";
import { VisitorLink } from "./VisitorLink";

export function AdminTop() {
  const { t } = useTranslation("admin");
  const { logout } = useAdmin();
  const isCase = useMatch("/admin/cases/:n") !== null;
  const theme = useShownTheme();
  const label = t(theme === "dark" ? "top.toDay" : "top.toNight");
  return (
    <>
      <header className="admin-top">
        <span className="brand">
          <AppName />
        </span>
        <nav className="admin-tabs" aria-label="Admin">
          {/* Also on a case's page: it is one of the cases. */}
          <NavLink to="/admin" end className={({ isActive }) => (isActive || isCase ? "active" : "")}>
            {t("shared.cases")}
          </NavLink>
          <NavLink to="/admin/reglages">{t("top.settings")}</NavLink>
        </nav>
        <button
          type="button"
          className="round-btn"
          onClick={() => pickTheme(theme === "dark" ? "notebook" : "dark")}
          aria-label={label}
          title={label}
        >
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
        <button type="button" className="btn light small" onClick={logout}>
          {t("top.logout")}
        </button>
      </header>
      <VisitorLink />
    </>
  );
}
