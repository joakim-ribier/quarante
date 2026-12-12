// The opening of a ready case, over the calendar (Sheet): a sealed
// envelope with the opening date printed on it. A touch on the seal starts
// it: the seal pops, the flap opens, the letter comes out, then the case
// shows.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { longDate } from "../lib/format";
import { Stamp } from "./Stamp";
import { WaxSeal } from "./WaxSeal";
import "./EnvelopeOpening.css";

type Phase = "closed" | "unseal" | "open" | "out" | "leave";

// How long each phase lasts, in ms (the CSS animations match).
const NEXT: Partial<Record<Phase, [Phase, number]>> = {
  unseal: ["open", 550],
  open: ["out", 800],
  out: ["leave", 1300],
  leave: ["leave", 450],
};

interface Props {
  n: number;
  /** The case's date (YYYY-MM-DD), printed on the envelope. */
  date: string;
  initials: string;
  recipient: string;
  /** The gift's name, once known; shown on the letter as it comes out. */
  title?: string;
  /** Called on the touch that starts it (the visitor's opening). */
  onStart?: () => void;
  /** Called when it is over and the case beneath should show. */
  onDone: () => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function EnvelopeOpening({ n, date, initials, recipient, title, onStart, onDone }: Props) {
  const { t } = useTranslation("visitor");
  const [phase, setPhase] = useState<Phase>("closed");
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const next = NEXT[phase];
    if (!next) return;
    const t = window.setTimeout(() => {
      if (phase === "leave") done.current();
      else setPhase(next[0]);
    }, next[1]);
    return () => window.clearTimeout(t);
  }, [phase]);

  const start = () => {
    if (phase !== "closed") return;
    onStart?.();
    if (reducedMotion()) done.current();
    else setPhase("unseal");
  };

  return (
    <div className={`opening phase-${phase}`} role="group" aria-label={t("envelope.label", { n })}>
      <p className="opening-hint" aria-live="polite">
        {phase === "closed" ? t("envelope.hint") : " "}
      </p>

      <div className="env">
        <div className="env-back" />
        <div className="env-letter">
          <span className="letter-title">{title ?? "…"}</span>
        </div>
        <div className="env-pocket" />
        <div className="env-flap" />
        <span className="env-stamp">
          <Stamp n={n} size={40} />
        </span>

        {recipient && <span className="env-to">{t("for", { ns: "common", name: recipient })}</span>}
        {date && <span className="env-date">{longDate(date)}</span>}

        <button type="button" className="env-seal" onClick={start} aria-label={t("envelope.unseal")}>
          <WaxSeal initials={initials} size={78} />
        </button>
      </div>

      <button type="button" className="opening-skip" onClick={() => (phase === "closed" ? start() : done.current())}>
        {t(phase === "closed" ? "envelope.open" : "envelope.skip")}
      </button>
    </div>
  );
}
