// Runs the admin's actions: busy while it runs, the button pressed for it
// spinning (aria-busy, styles/base.css), then a flash message saying how it
// went.

import { useCallback, useState } from "react";
import { toApiError } from "../api/http";

// The button of the click being handled, if any: an action run from its
// handler is that button's. Forgotten once the click is handled, so an
// action started later (a word kept while typing) spins none.
let pressed: HTMLButtonElement | null = null;
document.addEventListener(
  "click",
  (e) => {
    pressed = e.target instanceof Element ? e.target.closest("button") : null;
    setTimeout(() => (pressed = null));
  },
  true,
);

export interface Flash {
  ok: boolean;
  text: string;
}

export interface Action {
  busy: boolean;
  flash: Flash | null;
  /** Runs call; on success shows done (if given) and returns the result,
   *  on failure shows the error and returns undefined. */
  run: <T>(call: () => Promise<T>, done?: string) => Promise<T | undefined>;
  /** Shows a message of the caller's own, for an outcome run cannot word. */
  show: (flash: Flash | null) => void;
}

export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);

  const run = useCallback(async <T>(call: () => Promise<T>, done?: string) => {
    const button = pressed;
    button?.setAttribute("aria-busy", "true");
    setBusy(true);
    setFlash(null);
    try {
      const result = await call();
      if (done) setFlash({ ok: true, text: done });
      return result;
    } catch (e) {
      setFlash({ ok: false, text: toApiError(e).message });
      return undefined;
    } finally {
      button?.removeAttribute("aria-busy");
      setBusy(false);
    }
  }, []);

  return { busy, flash, run, show: setFlash };
}
