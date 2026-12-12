// A case, or her memories, over the calendar: the calendar stays behind,
// dimmed; the case's polaroid flies out of its card in the grid to its place,
// the rest follows. Closing flies it back into its card, or fades all when
// there is no such polaroid (the envelope, the memories). The cross, Escape or
// a touch beside the content close it; the focus then goes back to what opened
// it.

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fly } from "../lib/flight";
import { Cross } from "./icons";
import "./Sheet.css";

/** How long the sheet takes to fade out when no polaroid flies, in ms
 *  (Sheet.css). */
const FADE_MS = 300;

interface Props {
  /** Read by screen readers as its name. */
  label: string;
  /** The selector of what opened it: the case's card in the grid, or a button. */
  opener: string;
  /** The case's polaroid is there: it flies in then. */
  isShown: boolean;
  /** It flies from its card in the grid; else it rises in (after the
   *  envelope, in the preview). */
  isFromCard: boolean;
  /** The case; close flies the polaroid back, then calls onClose. */
  children: (close: () => void) => ReactNode;
  onClose: () => void;
}

/** A case's card in the grid behind (Sheet's opener). */
export const cardOf = (n: number) => `[data-case="${n}"]`;

const rectOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() ?? null;

export function Sheet({ label, opener, isShown, isFromCard, children, onClose }: Props) {
  const { t } = useTranslation("visitor");
  const body = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  // How it closes: the polaroid flying back, or all fading; none yet.
  const [closing, setClosing] = useState<"flying" | "fading" | null>(null);
  // Set at once: two closes in a row (Escape twice) make one.
  const isClosing = useRef(false);
  // Unmounted (replaced by a replay) before its close is over: it calls
  // onClose no more.
  const isGone = useRef(false);
  const polaroid = () => body.current?.querySelector<HTMLElement>(".polaroid") ?? null;

  useLayoutEffect(() => {
    const p = polaroid();
    if (isShown && p) fly(p, isFromCard ? rectOf(opener) : null, "in");
  }, [isShown]);

  const close = async () => {
    if (isClosing.current) return;
    isClosing.current = true;
    const p = polaroid();
    setClosing(p ? "flying" : "fading");
    const flight = p && fly(p, rectOf(opener), "out");
    await (flight ? flight.finished : new Promise((done) => window.setTimeout(done, FADE_MS))).catch(() => undefined);
    if (isGone.current) return;
    document.querySelector<HTMLElement>(opener)?.focus();
    onClose();
  };
  const latestClose = useRef(close);
  latestClose.current = close;

  // The calendar behind holds still; the focus comes in; Escape closes.
  useEffect(() => {
    isGone.current = false;
    const root = document.documentElement;
    root.classList.add("sheet-open");
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void latestClose.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      isGone.current = true;
      root.classList.remove("sheet-open");
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className={"sheet" + (closing ? ` closing ${closing}` : "")} role="dialog" aria-modal="true" aria-label={label}>
      <div className="sheet-backdrop" />
      {/* A touch beside the case, on the dimmed calendar, closes it. */}
      <div className="sheet-scroll" onClick={(e) => e.target === e.currentTarget && void close()}>
        <div className="sheet-body" ref={body}>
          {children(() => void close())}
        </div>
      </div>
      <button ref={closeBtn} type="button" className="round-btn sheet-close" onClick={() => void close()} aria-label={t("caseSheet.close")}>
        <Cross />
      </button>
    </div>
  );
}
