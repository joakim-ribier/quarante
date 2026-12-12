// An opened case, as the visitor sees it over the calendar (Sheet): the
// gift first; then her heart beside "Mon souvenir", where she writes her
// word and adds her photos of the moment. The admin's preview shows the
// same, the reply untouchable.

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CaseDetail, FramedPhoto as Photo, People } from "../api/types";
import { useReply } from "../hooks/useReply";
import { CaptureButton } from "./CaptureButton";
import { Flash } from "./Flash";
import { ReplyHeart } from "./ReplyHeart";
import { longDay, shortDate } from "../lib/format";
import { standIn, tape } from "../lib/look";
import { Chevron, Heart } from "./icons";
import { Stamp } from "./Stamp";
import { FramedPhoto } from "./FramedPhoto";
import { CENTERED } from "../lib/frame";
import "./CaseOpened.css";

interface Props {
  detail: CaseDetail;
  people: People;
  onBack: () => void;
  /** Replaces the "he knows you opened it" line, e.g. in the preview. */
  footnote?: ReactNode;
  /** The collage's photos: her souvenir's frame. */
  memories: Photo[];
  /** Takes the case as her reply changed it; none in the preview. */
  onChange?: (detail: CaseDetail) => void;
}

export function CaseOpened({ detail, people, onBack, footnote, memories, onChange }: Props) {
  const { t } = useTranslation("visitor");
  const { sender } = people;
  const when = detail.openedAt ? t("caseOpened.openedOn", { date: longDay(detail.openedAt) }) : t("caseOpened.notOpened");
  const reply = useReply(detail, onChange ?? (() => {}));
  return (
    <article className="case-page">
      <div className="polaroid">
        <span className="tape" style={{ background: tape(detail.n + 1) }} />
        <div className="photo" style={{ background: detail.photo ? undefined : standIn(detail.n) }}>
          {detail.photo ? (
            <FramedPhoto src={detail.photo} crop={detail.photoCrop ?? CENTERED} />
          ) : (
            <span className="hint">{t("caseOpened.photoHint")}</span>
          )}
        </div>
        <Stamp n={detail.n} size={60} postmark={detail.date ? shortDate(detail.date, true).toUpperCase() : ""} className="num" />
        <h1 className="name">{detail.title}</h1>
      </div>

      <section className="letter" aria-label={t("caseOpened.letter", { sender })}>
        <span className="when">{when}</span>
        {detail.message && <p>{detail.message}</p>}
        <span className="sign">{sender}</span>
      </section>

      <div className="facts">
        {detail.kind && (
          <div>
            <Heart />
            <span>{detail.kind}</span>
          </div>
        )}
        {footnote ?? (
          <div>
            <span className="dot blink" />
            {/* Worded for one sender or several ("Paul, Léa et Tom"). */}
            <span>{sender ? t("caseOpened.notifiedTo", { sender }) : t("caseOpened.notified")}</span>
          </div>
        )}
      </div>

      <div className="case-actions">
        <div className="case-keep">
          <ReplyHeart detail={detail} reply={reply} isLocked={!onChange} />
          <CaptureButton detail={detail} people={people} memories={memories} onChange={onChange} />
        </div>
        <button type="button" className="big-btn" onClick={onBack}>
          {t("caseOpened.back")}
          <Chevron dir="right" color="var(--postit)" />
        </button>
      </div>
      {/* A heart that failed to go says so. */}
      <Flash flash={reply.flash} />
    </article>
  );
}
