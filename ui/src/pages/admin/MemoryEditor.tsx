// A photo of the collage in FrameEditor: its framing, and the title and
// date written under it. Nothing is saved until "OK", or until the arrows (on screen or
// the keyboard's) go to the previous or next photo.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { Memory, MemoryInput } from "../../api/types";
import { Chevron } from "../../components/icons";
import { longDate, monthYear } from "../../lib/format";
import { memoryCaption } from "../../lib/look";
import { FrameEditor } from "../../components/FrameEditor";
import { useFraming } from "../../hooks/useFraming";
import { EmojiField } from "./EmojiField";

/** The server's limits (gift/validate.go): one line under the photo. */
const MEMORY_TITLE_MAX = 30;
const MEMORY_WHEN_MAX = 20;

/** Where the photo stands among the collage's, from 0. */
interface Place {
  index: number;
  count: number;
}

interface Props {
  memory: Memory;
  place: Place;
  busy: boolean;
  onSave: (input: MemoryInput) => void;
  /** To the photo before (-1) or after (1); changes first, or null when none. */
  onMove: (step: -1 | 1, changes: MemoryInput | null) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function MemoryEditor({ memory, place, busy, onSave, onMove, onDelete, onClose }: Props) {
  const { t } = useTranslation("admin");
  const framing = useFraming(memory.url, memory.crop);
  const { crop } = framing;
  const [title, setTitle] = useState(memory.title);
  const [when, setWhen] = useState(memory.when);
  const caption = memoryCaption({ title, when });

  const input = { crop, title, when };
  const isChanged = title.trim() !== memory.title || when.trim() !== memory.when || framing.isChanged;
  const isFirst = place.index === 0;
  const isLast = place.index === place.count - 1;
  const move = (step: -1 | 1) => onMove(step, isChanged ? input : null);

  // The keyboard's arrows too, except in a field: there they move the
  // caret, or the zoom.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      const isInField = e.target instanceof HTMLElement && e.target.closest("input, textarea, select") !== null;
      const hasModifier = e.altKey || e.ctrlKey || e.metaKey || e.shiftKey;
      if (!step || isInField || hasModifier || busy || (step < 0 ? isFirst : isLast)) return;
      e.preventDefault();
      move(step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // The month it was taken, offered for "Quand".
  const suggested = memory.takenAt && monthYear(memory.takenAt);

  return (
    <FrameEditor
      photo={memory.url}
      framing={framing}
      caption={caption}
      busy={busy}
      onSave={() => onSave(input)}
      onDelete={onDelete}
      onClose={onClose}
      nav={
        <div className="memory-nav">
          <button
            type="button"
            className="btn light"
            disabled={busy || isFirst}
            onClick={() => move(-1)}
            aria-label={t("memoryEditor.prev")}
          >
            <Chevron dir="left" />
          </button>
          <span>
            {place.index + 1} / {place.count}
          </span>
          <button type="button" className="btn light" disabled={busy || isLast} onClick={() => move(1)} aria-label={t("memoryEditor.next")}>
            <Chevron dir="right" />
          </button>
        </div>
      }
    >
      <p className="help taken">
        {takenLine(memory, t)}
        {/* Hers from a souvenir: offered, the admin's to take. */}
        {memory.herCaption && title !== memory.herCaption && (
          <button type="button" className="link" onClick={() => setTitle(memory.herCaption ?? "")}>
            {t("memoryEditor.useHers", { title: memory.herCaption })}
          </button>
        )}
        {memory.place && title !== memory.place && (
          <button type="button" className="link" onClick={() => setTitle(memory.place)}>
            {t("memoryEditor.useTitle", { title: memory.place })}
          </button>
        )}
        {suggested && when !== suggested && (
          <button type="button" className="link" onClick={() => setWhen(suggested)}>
            {t("memoryEditor.useWhen", { when: suggested })}
          </button>
        )}
      </p>
      <div className="memory-words">
        <EmojiField
          label={t("shared.title")}
          value={title}
          maxLength={MEMORY_TITLE_MAX}
          placeholder={t("memoryEditor.titlePlaceholder")}
          onChange={setTitle}
        />
        <label className="field">
          <span>{t("memoryEditor.when")}</span>
          <input
            value={when}
            maxLength={MEMORY_WHEN_MAX}
            placeholder={t("memoryEditor.whenPlaceholder")}
            onChange={(e) => setWhen(e.target.value)}
          />
        </label>
      </div>
    </FrameEditor>
  );
}

/** When and where the photo was taken, as its metadata said. */
function takenLine({ takenAt, place }: Memory, t: TFunction<"admin">): string {
  const day = takenAt && t("memoryEditor.takenDay", { date: longDate(takenAt) });
  const town = place && t("memoryEditor.takenTown", { place });
  if (!day && !town) return t("memoryEditor.takenUnknown");
  return t("memoryEditor.taken", { what: [day, town].filter(Boolean).join(" ") });
}
