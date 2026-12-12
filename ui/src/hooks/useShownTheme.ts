// The theme the pages show now, again each time it changes: the moon, the
// device turning to night (lib/theme.ts).

import { useSyncExternalStore } from "react";
import { shownTheme, type Theme } from "../lib/theme";

export function useShownTheme(): Theme {
  return useSyncExternalStore(onThemeChange, shownTheme);
}

/** Calls back when the root's data-theme changes. */
function onThemeChange(callback: () => void): () => void {
  const watch = new MutationObserver(callback);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}
