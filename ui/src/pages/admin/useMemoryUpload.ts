// Sending photos to the collage, one after the other: each is read as
// picked (when and where it was taken, its fingerprint), shrunk, then sent.
// A photo already there is skipped, one that fails does not stop the
// others; the admin reads the outcome at the end.

import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import { ApiError } from "../../api/http";
import type { Memory } from "../../api/types";
import type { Flash } from "../../hooks/useAction";
import { preparePhoto } from "../../lib/image";
import { fileHash, uploadReport, type UploadOutcome } from "../../lib/upload";

/** A memory's longest side once sent: room to zoom in a polaroid. */
const MEMORY_SIDE = 1400;

/** How far a batch has gone: photos done, of how many, and how much of the
 *  current one is sent (0 to 1). */
export interface UploadProgress {
  done: number;
  total: number;
  sent: number;
}

/** current: the memories now; onSent gets them after each photo; show
 *  tells the outcome. */
export function useMemoryUpload(current: Memory[], onSent: (after: Memory[]) => void, show: (flash: Flash | null) => void) {
  const { t } = useTranslation("admin");
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const send = async (files: File[]) => {
    const known = new Set(current.map((m) => m.source).filter(Boolean));
    const outcome: UploadOutcome = { added: 0, duplicates: 0, failed: [] };
    show(null);

    try {
      for (const [done, file] of files.entries()) {
        const total = files.length;
        setProgress({ done, total, sent: 0 });
        try {
          const source = await fileHash(file);
          if (source && known.has(source)) {
            outcome.duplicates++;
            continue;
          }
          const photo = await preparePhoto(file, MEMORY_SIDE, source);
          const after = await adminApi.addMemory(photo, (sent) => setProgress({ done, total, sent }));
          known.add(source);
          outcome.added++;
          onSent(after);
        } catch (e) {
          outcome.failed.push({ name: file.name, reason: reasonOf(e, t) });
        }
      }
    } finally {
      setProgress(null);
    }
    show({ ok: outcome.failed.length === 0, text: uploadReport(outcome) });
  };

  return { progress, send };
}

/** Why a photo failed, in a few words: the server's, or the browser could
 *  not read it (a format it does not open, like HEIC in Chrome). */
function reasonOf(e: unknown, t: TFunction<"admin">): string {
  if (e instanceof ApiError) return e.message.replace(/\.$/, "").toLowerCase();
  return t("memories.unreadable");
}
