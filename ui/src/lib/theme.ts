// The look of the pages: the accent colour the admin picks, and the theme,
// the notebook by day or at night (styles/dark.css), as the root's
// data-theme. The theme follows the device, unless the moon picked one in
// this browser; public/theme.js shows it before the page paints.

/** The notebook by day or at night. */
export type Theme = "notebook" | "dark";

/** Where this browser keeps the theme picked with the moon; public/theme.js
 *  reads it. */
const THEME_KEY = "quarante-theme";

const darkDevice = window.matchMedia("(prefers-color-scheme: dark)");

export function setAccent(accent: string) {
  document.documentElement.style.setProperty("--accent", accent);
}

/** The theme the pages show now (useShownTheme follows it). */
export function shownTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "notebook";
}

/** Shows the pages in this theme, kept in this browser. */
export function pickTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // No storage (private browsing): shown, not kept.
  }
  show(theme);
}

/** The theme picked in this browser, else the device's. */
function currentTheme(): Theme {
  try {
    const picked = localStorage.getItem(THEME_KEY);
    if (picked === "dark" || picked === "notebook") return picked;
  } catch {
    // No storage: the device's.
  }
  return darkDevice.matches ? "dark" : "notebook";
}

function show(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  // The browser's bars take the paper's colour.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--paper").trim());
}

// The device turning to night or day turns the pages too, unless picked.
darkDevice.addEventListener("change", () => show(currentTheme()));
show(currentTheme());
