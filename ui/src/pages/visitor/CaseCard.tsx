// One case of the grid, in its three looks.

import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { GridCase } from "../../api/types";
import { CaseDoodle } from "../../components/decor/CaseDoodle";
import { CountdownStamp } from "../../components/Countdown";
import { FramedPhoto } from "../../components/FramedPhoto";
import { Lock } from "../../components/icons";
import { Stamp } from "../../components/Stamp";
import { WaxSeal } from "../../components/WaxSeal";
import { isLastCase } from "../../lib/app";
import { shortDate } from "../../lib/format";
import { CENTERED } from "../../lib/frame";
import { standIn, tape, tilt } from "../../lib/look";
import "./case-card.css";

interface Props {
  c: GridCase;
  initials: string;
  /** Where the case leads, opened or ready. */
  to: string;
  /** A locked case leads there too (the admin's preview). */
  opensLocked?: boolean;
}

export function CaseCard({ c, initials, to, opensLocked }: Props) {
  const { t } = useTranslation("visitor");
  const last = isLastCase(c.n);
  const wide = last ? " wide" : "";
  const r = tilt(c.n);
  // The tilt goes through a CSS variable so hover can straighten the card.
  const tiltStyle = { "--r": `${r}deg` } as CSSProperties;

  if (c.state === "open") {
    return (
      <Link
        to={to}
        className={"polaroid-mini" + wide}
        style={tiltStyle}
        data-case={c.n}
        aria-label={t("caseCard.open", { n: c.n, title: c.title })}
      >
        <span className="tape" style={{ background: tape(c.n), transform: `rotate(${-r * 2}deg)` }} />
        {/* The framed photo, its middle band in this low window. */}
        <span className="photo" style={c.photo ? undefined : { backgroundImage: standIn(c.n) }}>
          {c.photo && <FramedPhoto src={c.photo} crop={c.photoCrop ?? CENTERED} />}
        </span>
        <Stamp n={c.n} size={26} className="num" />
        <span className="name">{c.title}</span>
      </Link>
    );
  }

  if (c.state === "ready") {
    return (
      <Link to={to} className={"envelope tremble" + wide} data-case={c.n} aria-label={t("caseCard.ready", { n: c.n })}>
        <span className="flap" />
        <Stamp n={c.n} size={26} className="num" />
        <WaxSeal initials={initials} size={last ? 60 : 54} />
        <span className="go">{t("caseCard.go")}</span>
      </Link>
    );
  }

  const date = c.date ? shortDate(c.date, last) : t("caseCard.soon");
  // A locked case's ticket: a picture, or a link in the admin's preview. A
  // function, not a component: the countdown inside keeps its state.
  const ticket = (className: string, label: string, children: ReactNode) =>
    opensLocked ? (
      <Link to={to} className={className} style={tiltStyle} data-case={c.n} aria-label={label}>
        {children}
      </Link>
    ) : (
      <div className={className} style={tiltStyle} role="img" aria-label={label}>
        {children}
      </div>
    );
  if (c.opensAt) {
    // Activated: it opens at a known time, counted down on the ticket.
    return ticket(
      "ticket scheduled" + wide,
      t("caseCard.opensOn", { n: c.n, date }),
      <>
        <CaseDoodle n={c.n} />
        <span className="num">{c.n}</span>
        <CountdownStamp at={c.opensAt} />
        <span className="date small">
          <Lock />
          {date}
        </span>
      </>,
    );
  }

  return ticket(
    "ticket" + wide,
    c.date ? t("caseCard.lockedUntil", { n: c.n, date }) : t("caseCard.lockedSoon", { n: c.n }),
    <>
      <CaseDoodle n={c.n} />
      <span className="num">{c.n}</span>
      <span className="date">
        <Lock />
        {date}
      </span>
    </>,
  );
}
