// Runs the page's actions: busy while it runs, the button pressed for it
// spinning (aria-busy, styles/base.css), then a toast saying how it went.

import { useCallback, useRef, useState } from "react";
import { toApiError } from "../api/http";
import { type Notice, notify, unnotify } from "../components/Toasts";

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

export interface Action {
  busy: boolean;
  /** Runs call; on success shows done (if given) and returns the result,
   *  on failure shows the error and returns undefined. */
  run: <T>(call: () => Promise<T>, done?: string) => Promise<T | undefined>;
  /** Shows a message of the caller's own, for an outcome run cannot word;
   *  null takes back the error shown last. */
  show: (notice: Notice | null) => void;
}

export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  // Its last error, still shown until closed: taken back as it tries again.
  const lastError = useRef<string | number | null>(null);

  const show = useCallback((notice: Notice | null) => {
    if (lastError.current !== null) unnotify(lastError.current);
    lastError.current = null;
    if (!notice) return;
    const id = notify(notice);
    if (!notice.ok) lastError.current = id;
  }, []);

  const run = useCallback(
    async <T>(call: () => Promise<T>, done?: string) => {
      const button = pressed;
      button?.setAttribute("aria-busy", "true");
      setBusy(true);
      show(null);
      try {
        const result = await call();
        if (done) show({ ok: true, text: done });
        return result;
      } catch (e) {
        show({ ok: false, text: toApiError(e).message });
        return undefined;
      } finally {
        button?.removeAttribute("aria-busy");
        setBusy(false);
      }
    },
    [show],
  );

  return { busy, run, show };
}
