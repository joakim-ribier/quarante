// The moon (or the sun) in the corner of her calendar: a touch turns the
// pages to night, or back to day, kept in this browser (lib/theme.ts).
// The admin's preview has the same button.

import { useTranslation } from "react-i18next";
import { Moon, Sun } from "../../components/icons";
import { useShownTheme } from "../../hooks/useShownTheme";
import { pickTheme, type Theme } from "../../lib/theme";

export function ThemeToggle() {
  const { t } = useTranslation("visitor");
  const current = useShownTheme();
  const next: Theme = current === "dark" ? "notebook" : "dark";
  const label = t("themeToggle.label", { current: t(`themeToggle.${current}`), next: t(`themeToggle.${next}`) });
  return (
    <button type="button" className="round-btn theme-toggle" onClick={() => pickTheme(next)} aria-label={label} title={label}>
      {current === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
