// Composing the picture "Mon souvenir" makes: a live preview, her photos of
// the moment and the collage's photos in a strip below, dragged onto the
// slots beside the gift (or touched, to fill the first empty one). Mouse
// and finger alike. Photos of the moment can be added from the strip: as
// many as the slots, to fill them all with hers; one placed is framed with
// a click on it (MomentEditor). Her word on the gift is written here too,
// under the picture as she types (ReplyWord), and kept without a word: once
// it rests, and when the window closes. So is her draft (the day, the
// captions, the photos laid), taken up where she stopped until she makes it. The picture starts in the pages'
// style, and turns to night or day here alone (the moon in its corner).
// Made, it is kept once for all, and mailed to her (SouvenirView shows it
// after); in the admin's preview it is only downloaded.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toApiError } from "../api/http";
import type { CaseDetail, Draft, FramedPhoto as Photo, People } from "../api/types";
import {
  type Box,
  besideOfDraft,
  captureInputOf,
  draftOf,
  drawCase,
  giftDayOf,
  recipeOf,
  momentsOf,
  type PictureText,
  shareCapture,
  startingBeside,
  stripOf,
  toJpeg,
} from "../lib/capture";
import { HEIGHT, WIDTH } from "../lib/captureKit";
import { useDebounced } from "../hooks/useDebounced";
import { useDrag } from "../hooks/useDrag";
import { type ReplyActions, useReply } from "../hooks/useReply";
import { MAX_REPLY_PHOTOS } from "../lib/app";
import { memoryCaption } from "../lib/look";
import { shownTheme, type Theme } from "../lib/theme";
import { progressShare } from "../lib/upload";
import { Flash } from "./Flash";
import { DragGhost } from "./DragGhost";
import { FramedPhoto } from "./FramedPhoto";
import { Chevron, Cross, Moon, Sun } from "./icons";
import { Modal } from "./Modal";
import { MomentEditor } from "./MomentEditor";
import { PhotoFiles } from "./PhotoFiles";
import { PictureWords } from "./PictureWords";
import { ProgressBar } from "./ProgressBar";
import { ReplyWord } from "./ReplyWord";
import "./CaptureComposer.css";

/** An empty picture of the souvenir's size: its place kept, at the size it
 *  will have, while it is drawn. */
const BLANK = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"/>`)}`;

interface Props {
  detail: CaseDetail;
  people: People;
  memories: Photo[];
  /** Takes the case once her photos of the moment are added here; none in
   *  the admin's preview, where none can be. */
  onChange?: (detail: CaseDetail) => void;
  onClose: () => void;
}

/** The slots once her moments changed: one gone leaves its place empty, one
 *  framed again shows so, its caption kept; one added takes the first empty
 *  place, else the first holding none of hers. */
function withMoments(slots: Slots, before: Photo[], after: Photo[]): Slots {
  const isAfter = (p: Photo | null) => after.some((m) => m.url === p?.url);
  const next = slots.map((p) => {
    if (!p || !before.some((m) => m.url === p.url)) return p;
    const framed = after.find((m) => m.url === p.url);
    return framed ? { ...framed, title: p.title } : null;
  });
  for (const added of after.filter((m) => !before.some((b) => b.url === m.url))) {
    const at = [next.indexOf(null), next.findIndex((p) => !isAfter(p))].find((i) => i >= 0);
    if (at !== undefined) next[at] = added;
  }
  return next;
}

/** How long it rests before it is kept, in ms. */
const WORD_KEEP = 1500;

type Slots = (Photo | null)[];

export function CaptureComposer({ detail, people, memories, onChange, onClose }: Props) {
  const { t } = useTranslation("visitor");
  const moments = momentsOf(detail);
  const photos = stripOf(detail, memories);
  // A slot's caption is its photo's title, hers to change: on the picture only.
  // Taken up as she left it, else started afresh: a draft with no photo
  // left laid (hers removed since) starts afresh too, on its day.
  const draft = detail.reply?.draft;
  const [beside, setBeside] = useState<Slots>(() => {
    const kept = draft && besideOfDraft(draft, photos);
    return kept?.some(Boolean) ? kept : startingBeside(detail, memories, draft?.day);
  });
  const caption = (slot: number, title: string) => setBeside((b) => b.map((p, i) => (i === slot && p ? { ...p, title, when: "" } : p)));
  const [day, setDay] = useState(draft?.day || giftDayOf(detail));
  // Another day lays that day's photos in the places she left as they
  // started: those she chose or captioned stay.
  const changeDay = (next: string) => {
    const before = startingBeside(detail, memories, day);
    const after = startingBeside(detail, memories, next);
    const isAsStarted = (p: Photo | null, q: Photo | null) => p?.url === q?.url && (!p || !q || memoryCaption(p) === memoryCaption(q));
    setBeside((b) => b.map((p, i) => (isAsStarted(p, before[i]) ? after[i] : p)));
    setDay(next);
  };
  const [giftCaption, setGiftCaption] = useState(draft?.giftCaption ?? "");
  const reply = useReply(detail, (next) => {
    onChange?.(next);
    setBeside((b) => withMoments(b, moments, momentsOf(next)));
  });
  const room = MAX_REPLY_PHOTOS - moments.length;
  // Her photo being framed, by its id: gone once removed.
  const [editing, setEditing] = useState<string | null>(null);
  const edited = detail.reply?.photos.find((p) => p.id === editing);
  const momentId = (url: string) => detail.reply?.photos.find((p) => p.url === url)?.id ?? null;
  const [word, setWord] = useState(detail.reply?.word ?? "");
  const [isWordShown, setWordShown] = useState(true);
  const [theme, setTheme] = useState<Theme>(shownTheme);
  const preview = usePreview(detail, people, beside, isWordShown ? word : "", { day, giftCaption }, theme);
  const keepReply = useKeepReply(detail, word, draftOf(detail, beside, { day, giftCaption }), onChange && reply);
  const close = () => {
    keepReply();
    onClose();
  };
  // Why it failed, as she can read it; null while it has not.
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const drag = useDrag<Photo>((photo, slot) => setBeside((b) => b.map((p, i) => (i === slot ? photo : p))), { touch: "upwards" });

  const place = (photo: Photo) =>
    setBeside((b) => {
      const empty = b.indexOf(null);
      return empty < 0 ? b : b.map((p, i) => (i === empty ? photo : p));
    });
  // Hers is kept and mailed as it is shared: the share sheet opens at once,
  // while her touch still allows it.
  const make = async () => {
    if (!preview.picture) return;
    const { blob, theme: drawn } = preview.picture;
    const recipe = recipeOf(captureInputOf(detail, people, beside, isWordShown ? word : "", { day, giftCaption }), drawn);
    setBusy(true);
    setFailed(null);
    try {
      if (onChange) keepReply();
      await Promise.all([onChange && reply.keepSouvenir(blob, recipe), shareCapture(blob, detail.n)]);
    } catch (e) {
      // An input refused says which one; anything else, to try again.
      const err = toApiError(e);
      setFailed(err.status === 400 ? err.message : t(onChange ? "composer.makeFailed" : "souvenir.downloadFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal label={t("souvenir.title")} onClose={close}>
      <div className="composer">
        {/* Its places in the shown picture's colours, by day or at night:
            they turn with it, not before. */}
        <div className="composer-picture" data-theme={preview.picture?.theme ?? theme}>
          {preview.picture ? (
            <img src={preview.picture.url} alt={t("composer.alt", { n: detail.n })} draggable={false} />
          ) : (
            <>
              <img className="composer-wait" src={BLANK} alt="" draggable={false} />
              {preview.failed ? (
                <p className="help">{t("composer.failed")}</p>
              ) : (
                <div className="composer-developing" role="status">
                  <span className="visually-hidden">{t("wait", { ns: "common" })}</span>
                </div>
              )}
            </>
          )}
          {preview.picture &&
            preview.slots.map((box, i) => (
              <div
                key={i}
                data-drop={i}
                className={
                  "composer-slot" + (beside[i] ? " filled" : " empty") + (drag.isDragging ? " open" : "") + (drag.over === i ? " over" : "")
                }
                style={boxStyle(box)}
              >
                {beside[i] ? (
                  <>
                    {/* One of hers: a click frames it. */}
                    {onChange && momentId(beside[i].url) && (
                      <button
                        type="button"
                        className="composer-slot-frame"
                        aria-label={t("composer.frameSlot", { place: i + 1 })}
                        onClick={() => setEditing(momentId(beside[i]?.url ?? ""))}
                      />
                    )}
                    <button
                      type="button"
                      className="composer-remove"
                      aria-label={t("composer.removeSlot", { place: i + 1 })}
                      onClick={() => setBeside((b) => b.map((p, j) => (j === i ? null : p)))}
                    >
                      ×
                    </button>
                  </>
                ) : (
                  <span>{t("composer.dropHere")}</span>
                )}
              </div>
            ))}
          {/* The picture alone turns to night or day, not the pages. */}
          {preview.picture && (
            <button
              type="button"
              className="round-btn composer-style"
              onClick={() => setTheme(theme === "dark" ? "notebook" : "dark")}
              aria-label={t(theme === "dark" ? "composer.dayPicture" : "composer.nightPicture")}
              title={t(theme === "dark" ? "composer.dayPicture" : "composer.nightPicture")}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </button>
          )}
          <button type="button" className="round-btn composer-close" onClick={close} aria-label={t("close", { ns: "common" })}>
            <Cross />
          </button>
        </div>

        <div className="composer-side">
          <ReplyWord value={word} onChange={setWord} isLocked={!onChange} isShown={isWordShown} onShownChange={setWordShown} />
          <PictureWords
            day={day}
            onDayChange={changeDay}
            gift={{ photo: detail.photo, crop: detail.photoCrop }}
            giftCaption={giftCaption}
            onGiftCaptionChange={setGiftCaption}
            slots={beside}
            onCaptionChange={caption}
          />

          {(photos.length > 0 || onChange) && (
            <>
              <p className="help">
                {t("composer.place")}
                {onChange && moments.length > 0 && ` ${t("composer.frame")}`}
              </p>
              <Strip>
                {onChange && room > 0 && (
                  <li>
                    <PhotoFiles
                      className="composer-thumb composer-add"
                      label={
                        moments.length ? t("composer.another", { added: moments.length, max: MAX_REPLY_PHOTOS }) : t("composer.addMoments")
                      }
                      isMultiple
                      disabled={reply.busy}
                      onFiles={(files) => void reply.addPhotos(files, "")}
                    />
                  </li>
                )}
                {photos.map((m) => (
                  <li key={m.url}>
                    <button
                      type="button"
                      className={"composer-thumb" + (beside.some((b) => b?.url === m.url) ? " used" : "")}
                      {...drag.handle(m)}
                      onClick={() => drag.wasDrag() || place(m)}
                      aria-label={m.title ? t("composer.add", { title: m.title }) : t("composer.addThis")}
                    >
                      <FramedPhoto src={m.thumb} crop={m.crop} />
                    </button>
                  </li>
                ))}
              </Strip>
              {reply.sending && (
                <ProgressBar
                  value={progressShare(reply.sending)}
                  label={
                    reply.sending.total > 1
                      ? t("composer.sendingOf", { n: reply.sending.done + 1, total: reply.sending.total })
                      : t("composer.sending")
                  }
                />
              )}
            </>
          )}

          {!edited && <Flash flash={reply.flash} />}
          {edited && <MomentEditor key={edited.id} photo={edited} reply={reply} onClose={() => setEditing(null)} />}
          {failed && <p className="msg error">{failed}</p>}
          {onChange && <p className="help">{t("composer.once")}</p>}
          <button type="button" className="big-btn" disabled={!preview.picture || busy} onClick={make}>
            {busy ? t("wait", { ns: "common" }) : t(onChange ? "composer.make" : "souvenir.download")}
          </button>
        </div>
      </div>
      {drag.ghost && (
        <DragGhost x={drag.ghost.x} y={drag.ghost.y}>
          <FramedPhoto src={drag.ghost.item.thumb} crop={drag.ghost.item.crop} />
        </DragGhost>
      )}
    </Modal>
  );
}

/** The strip of photos, with arrows to scroll it a screenful each way;
 *  an arrow fades out at its end. */
function Strip({ children }: { children: ReactNode }) {
  const { t } = useTranslation("visitor");
  const list = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ isStart: true, isEnd: false });

  const measure = () => {
    const el = list.current;
    if (!el) return;
    setEnds({ isStart: el.scrollLeft <= 1, isEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  };
  // Measured once laid out (the window opens after its content mounts),
  // and again when it resizes.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, []);
  const scroll = (dir: -1 | 1) => {
    const el = list.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="composer-strip-row">
      <button type="button" className="round-btn" disabled={ends.isStart} onClick={() => scroll(-1)} aria-label={t("composer.previous")}>
        <Chevron dir="left" />
      </button>
      <ul ref={list} className="composer-strip" onScroll={measure}>
        {children}
      </ul>
      <button type="button" className="round-btn" disabled={ends.isEnd} onClick={() => scroll(1)} aria-label={t("composer.next")}>
        <Chevron dir="right" />
      </button>
    </div>
  );
}

function boxStyle(box: Box) {
  return { left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` };
}

/** The picture for these slots, her word and this theme, redrawn when they
 *  change; the last one stays shown until the next is ready to show. */
function usePreview(detail: CaseDetail, people: People, beside: Slots, word: string, words: PictureText, theme: Theme) {
  const [picture, setPicture] = useState<{ blob: Blob; url: string; theme: Theme } | null>(null);
  const [slots, setSlots] = useState<Box[]>([]);
  const [failed, setFailed] = useState(false);
  // The case and people as when the window opened: re-renders do not redraw.
  const [base] = useState({ detail, people });

  useEffect(() => {
    let isStale = false;
    drawCase(captureInputOf(base.detail, base.people, beside, word, words), theme)
      .then(async ({ canvas, slots }) => {
        const blob = await toJpeg(canvas);
        const url = URL.createObjectURL(blob);
        // Decoded before it replaces the last: no blank between them.
        const img = new Image();
        img.src = url;
        await img.decode();
        return { blob, url, slots };
      })
      .then(({ blob, url, slots }) => {
        if (isStale) return URL.revokeObjectURL(url);
        setSlots(slots);
        setPicture({ blob, url, theme });
      })
      .catch(() => !isStale && setFailed(true));
    return () => {
      isStale = true;
    };
  }, [base, beside, word, words.day, words.giftCaption, theme]);

  // A picture's address, freed once another shows or the window goes.
  useEffect(() => {
    const shown = picture?.url;
    return () => {
      if (shown) URL.revokeObjectURL(shown);
    };
  }, [picture]);
  return { picture, slots, failed };
}

/** Keeps her word and her draft on the case once they rest a while;
 *  returns what keeps them at once (the window closing). Quiet: her
 *  souvenir is what she makes, they go with it. Once it is made, her word
 *  alone. Without reply (the admin's preview), keeps nothing. */
function useKeepReply(detail: CaseDetail, word: string, draft: Draft, reply: ReplyActions | undefined) {
  // As it opened: nothing to keep until she changes it.
  const [opened] = useState(() => JSON.stringify(detail.reply?.draft ?? draft));
  const now = JSON.stringify({ word: word.trim(), draft });
  const keep = (next: string) => {
    if (!reply) return;
    const { word: nextWord, draft: nextDraft } = JSON.parse(next) as { word: string; draft: Draft };
    const isMade = detail.reply?.souvenir !== undefined;
    const kept = detail.reply?.draft ? JSON.stringify(detail.reply.draft) : opened;
    const isDraftChanged = !isMade && JSON.stringify(nextDraft) !== kept;
    if (nextWord === (detail.reply?.word ?? "") && !isDraftChanged) return;
    void reply.send({ heart: detail.reply?.heart ?? false, word: nextWord, ...(isDraftChanged && { draft: nextDraft }) }, "");
  };
  const resting = useDebounced(now, WORD_KEEP);
  // Kept when they rest, not each time the case changes.
  useEffect(() => keep(resting), [resting]);
  return () => keep(now);
}
