// The photos of the collage background: family memories, apart from the
// gifts. They are sent whole, then framed here in their polaroid.

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import type { Memory, MemoryInput } from "../../api/types";
import { Flash } from "../../components/Flash";
import { MemoryPolaroid } from "../../components/decor/MemoryPolaroid";
import { FramedPhoto } from "../../components/FramedPhoto";
import { Modal } from "../../components/Modal";
import { ProgressBar } from "../../components/ProgressBar";
import { useAction } from "../../hooks/useAction";
import { useLoad } from "../../hooks/useLoad";
import { memoryCaption, tilt } from "../../lib/look";
import { newestFirst } from "../../lib/newest";
import { ConfirmDialog } from "./ConfirmDialog";
import { MemoryEditor } from "./MemoryEditor";
import { PhotoFiles } from "../../components/PhotoFiles";
import { useMemoryUpload } from "./useMemoryUpload";

export function MemoriesCard() {
  const { t } = useTranslation("admin");
  const { data: sent, setData, error } = useLoad(adminApi.memories, []);
  const memories = useMemo(() => sent && newestFirst(sent), [sent]);
  const { data: status } = useLoad(adminApi.status, []);
  const { busy, flash, run, show } = useAction();
  const [editing, setEditing] = useState<string | null>(null);
  // The photo under the mouse, shown over its tile at its size on the collage.
  const [hovered, setHovered] = useState<string | null>(null);
  // Only the photos with no words yet, to write them one after the other.
  const [onlyUntitled, setOnlyUntitled] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const apply = async (call: () => Promise<Memory[]>, done: string) => {
    const next = await run(call, done);
    if (next) setData(next);
    return next;
  };
  const count = memories?.length ?? 0;
  const untitled = memories?.filter((m) => !memoryCaption(m)).length ?? 0;
  const withThumb = memories?.filter((m) => m.hasThumb).length ?? 0;
  // The one being edited stays, even once it has words: until the next.
  const shown = (onlyUntitled ? memories?.filter((m) => !memoryCaption(m) || m.id === editing) : memories) ?? [];
  const index = shown.findIndex((m) => m.id === editing);
  const edited = shown[index];

  // To the photo beside, saving the one left when it changed.
  const move = async (step: -1 | 1, changes: MemoryInput | null) => {
    const next = shown[index + step];
    if (!edited || !next) return;
    if (changes && !(await apply(() => adminApi.updateMemory(edited.id, changes), t("shared.photoSaved")))) return;
    setEditing(next.id);
  };

  const upload = useMemoryUpload(sent ?? [], setData, show);
  const sending = upload.progress;
  const isBusy = busy || sending !== null;

  return (
    <section className="card">
      <h2>{t("memories.heading")}</h2>
      <p className="help">{t("memories.help")}</p>
      {status && <p className="msg info">{status.towns > 0 ? t("memories.towns", { n: status.towns }) : t("memories.noTowns")}</p>}
      {count > 0 && (
        <p className={"msg " + (withThumb < count ? "error" : "info")}>
          {t(withThumb < count ? "memories.thumbsMissing" : "memories.thumbs", { n: withThumb, total: count })}
        </p>
      )}
      {!edited && <Flash flash={flash ?? (error && { ok: false, text: error.message })} />}
      {edited && (
        <Modal label={t("shared.framePhoto")} onClose={() => setEditing(null)}>
          <Flash flash={flash} />
          <MemoryEditor
            key={edited.id}
            memory={edited}
            place={{ index, count: shown.length }}
            busy={busy}
            onMove={move}
            onClose={() => setEditing(null)}
            onSave={async (input) => {
              if (await apply(() => adminApi.updateMemory(edited.id, input), t("shared.photoSaved"))) setEditing(null);
            }}
            onDelete={async () => {
              if (await apply(() => adminApi.deleteMemory(edited.id), "")) setEditing(null);
            }}
          />
        </Modal>
      )}
      {/* Above the photos: within reach, however many they are. */}
      <div className="btns">
        <PhotoFiles
          label={sending ? t("memories.sending") : t("memories.add", { n: count })}
          isMultiple
          disabled={isBusy}
          onFiles={(files) => void upload.send(files)}
        />
        {count > 0 && (
          <button type="button" className="btn danger" disabled={isBusy} onClick={() => setIsClearing(true)}>
            {t("memories.clear")}
          </button>
        )}
      </div>
      {sending && (
        <ProgressBar
          value={(sending.done + sending.sent) / sending.total}
          label={sending.total > 1 ? t("memories.progressOf", { n: sending.done + 1, total: sending.total }) : t("memories.progress")}
        />
      )}
      {count > 0 && (
        <div className="chips memories-filter" role="group" aria-label={t("memories.shown")}>
          <button type="button" className="chip" aria-pressed={!onlyUntitled} onClick={() => setOnlyUntitled(false)}>
            {t("memories.all", { n: count })}
          </button>
          <button type="button" className="chip" aria-pressed={onlyUntitled} onClick={() => setOnlyUntitled(true)}>
            {t("memories.untitled", { n: untitled })}
          </button>
        </div>
      )}
      {onlyUntitled && shown.length === 0 && <p className="help">{t("memories.allTitled")}</p>}
      {shown.length > 0 && (
        <ul className="memories">
          {shown.map((m, i) => (
            <li
              key={m.id}
              // A mouse only: a finger's tap opens the editor, with no zoom left behind.
              onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(m.id)}
              onPointerLeave={() => setHovered(null)}
            >
              {hovered === m.id && <MemoryPolaroid photo={m} seed={i} className="memory-zoom" isThumb />}
              <button
                type="button"
                className={"memory-polaroid" + (m.id === editing ? " selected" : "")}
                style={{ rotate: `${tilt(i) * 1.5}deg` }}
                onClick={() => setEditing(m.id)}
                aria-label={t("memories.frameN", { n: i + 1 })}
              >
                <FramedPhoto src={m.thumb} crop={m.crop} />
                {/* The words on the band, or what is missing: seen at a glance. */}
                <span className={"memory-words-band" + (memoryCaption(m) ? "" : " missing")}>
                  {memoryCaption(m) || (m.herCaption ? t("memories.herCaption", { title: m.herCaption }) : t("shared.untitledBand"))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {isClearing && (
        <ConfirmDialog
          title={t("memories.clearTitle")}
          word={t("memories.clearWord")}
          action={t("memories.clearAction", { count })}
          onCancel={() => setIsClearing(false)}
          onConfirm={() => {
            setIsClearing(false);
            setEditing(null);
            void apply(adminApi.clearMemories, t("memories.cleared"));
          }}
        >
          {t("memories.clearWarning", { count })}
        </ConfirmDialog>
      )}
    </section>
  );
}
