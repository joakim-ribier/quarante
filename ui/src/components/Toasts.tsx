// How an action went, in a toast at the top of the screen, on the admin's
// pages as on hers. A window open (a modal dialog) puts the rest of the page
// out of reach, under it: the toasts show in the topmost one, else on the
// page.

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Toaster } from "./ui/sonner";

/** An outcome to say: ok, gone on its own; else an error, kept until
 *  closed. */
export interface Notice {
  ok: boolean;
  text: string;
}

/** Says notice; returns its id, to take it back. */
export const notify = ({ ok, text }: Notice) => (ok ? toast.success(text) : toast.error(text, { duration: Infinity }));

export const unnotify = (id: string | number) => toast.dismiss(id);

// The windows open, the last on top.
let layers: HTMLElement[] = [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Shows the toasts in the window ref while it is open. */
export function useToastLayer(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    layers = [...layers, el];
    changed();
    return () => {
      layers = layers.filter((l) => l !== el);
      changed();
    };
  }, [ref]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The one place toasts show, once in the app. */
export function Toasts() {
  const layer = useSyncExternalStore(subscribe, () => layers.at(-1) ?? null);
  return createPortal(<Toaster position="top-center" />, layer ?? document.body);
}
