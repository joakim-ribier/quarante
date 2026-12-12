// Reloads a page when the first of some instants comes: a countdown at zero
// turns into its case, without the visitor reloading.

import { useEffect } from "react";

/** A day at most: timers longer than ~24 days fire at once. */
const MAX_WAIT = 24 * 3600_000;

/** Calls reload a second after the earliest of instants (ISO), if any. */
export function useReloadAt(instants: (string | undefined)[], reload: () => void) {
  const first = instants
    .filter((at): at is string => !!at)
    .map((at) => Date.parse(at))
    .reduce((a, b) => Math.min(a, b), Infinity);

  useEffect(() => {
    if (first === Infinity) return;
    const id = setTimeout(reload, Math.min(MAX_WAIT, Math.max(0, first - Date.now()) + 1000));
    return () => clearTimeout(id);
  }, [first, reload]);
}
