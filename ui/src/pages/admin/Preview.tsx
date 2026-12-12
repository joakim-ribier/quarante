// A case as the visitor will see it, without opening it for her: over her
// calendar, the opening plays first, then the case; closed, her calendar
// stays, "Rejouer" plays it all again, each card, even locked, leads to
// its own preview.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router";
import { adminApi } from "../../api/admin";
import { CaseOpened } from "../../components/CaseOpened";
import { cardOf, Sheet } from "../../components/Sheet";
import { EnvelopeOpening } from "../../components/EnvelopeOpening";
import { PageStyle } from "../../components/decor/PageStyle";
import { CalendarView } from "../visitor/CalendarView";
import { ThemeToggle } from "../visitor/ThemeToggle";
import { Failure, Loading } from "../../components/Notice";
import { useLoad } from "../../hooks/useLoad";
import { setAccent } from "../../lib/theme";
import { CapturePreview } from "./CapturePreview";
import { usePageTitle } from "../../hooks/usePageTitle";

// The case, the settings, and her calendar for the page behind (its
// photos' links are the admin's).
const loadPreview = (n: number) => Promise.all([adminApi.case(n), adminApi.settings(), adminApi.calendar()]);

/** Another case's preview, from a card of her calendar. */
const previewLink = (n: number) => `/admin/cases/${n}/apercu`;

export function Preview() {
  const n = Number(useParams().n);
  // Each case's preview starts afresh: its opening plays.
  return <CasePreview key={n} n={n} />;
}

function CasePreview({ n }: { n: number }) {
  const { t } = useTranslation("admin");
  usePageTitle(t("preview.title", { n }));
  const { data, error } = useLoad(() => loadPreview(n), [n]);
  const [isPlaying, setPlaying] = useState(true);
  const [isOpen, setOpen] = useState(true);
  // Each replay opens the case afresh.
  const [replays, setReplays] = useState(0);
  const replay = () => {
    setReplays((r) => r + 1);
    setOpen(true);
    setPlaying(true);
  };
  // Its own card, touched again in her calendar, leads to this same page:
  // the router stays, the opening plays again.
  const { key } = useLocation();
  const shownKey = useRef(key);
  useEffect(() => {
    if (key === shownKey.current) return;
    shownKey.current = key;
    replay();
  }, [key]);

  useEffect(() => {
    if (data) setAccent(data[1].accent);
  }, [data]);

  if (error) return <Failure error={error} />;
  if (!data) return <Loading />;

  const [c, settings, calendar] = data;
  const { memories } = calendar;
  const edit = `/admin/cases/${n}`;
  return (
    <>
      <PageStyle />
      <div className="preview-banner" role="note">
        <span>
          {t("shared.preview")}
          <span className="note-more">{t("preview.nothingSent")}</span>
        </span>
        <button type="button" className="link-btn" onClick={replay}>
          {t("preview.replay")}
        </button>
        <CapturePreview detail={c} people={settings} memories={memories} />
        <Link to={edit} className="link-btn">
          {t("preview.edit")}
        </Link>
      </div>
      {/* Her calendar behind, as she sees it; the case over it, back into
          its card when closed. */}
      <CalendarView data={calendar} themeToggle={<ThemeToggle />} linkTo={previewLink} opensLocked />
      {isOpen && (
        <Sheet
          key={replays}
          label={t("case", { ns: "common", n })}
          opener={cardOf(n)}
          isShown={!isPlaying}
          isFromCard={false}
          onClose={() => setOpen(false)}
        >
          {(close) =>
            isPlaying ? (
              <EnvelopeOpening
                n={n}
                date={c.date}
                initials={settings.initials}
                recipient={settings.recipient}
                title={c.title || t("shared.untitled")}
                onDone={() => setPlaying(false)}
              />
            ) : (
              <CaseOpened
                detail={c}
                people={settings}
                memories={memories}
                onBack={close}
                footnote={c.title ? undefined : <div>{t("preview.noTitle")}</div>}
              />
            )
          }
        </Sheet>
      )}
    </>
  );
}
