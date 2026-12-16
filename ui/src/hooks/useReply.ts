// Her reply to an open case, from its page: heart and word, photos of the
// moment and their framing, the souvenir. Each call answers the case whole,
// handed to onChange.

import type { CaseDetail, Crop, Recipe, ReplyInput } from "../api/types";
import { visitorApi } from "../api/visitor";
import { MAX_REPLY_PHOTOS } from "../lib/app";
import { preparePhoto } from "../lib/image";
import { useAction } from "./useAction";

/** A photo of the moment's longest side once sent. */
const MOMENT_SIDE = 1600;

export function useReply(detail: CaseDetail, onChange: (detail: CaseDetail) => void) {
  const { busy, flash, run } = useAction();
  const n = detail.n;

  const apply = async (call: () => Promise<CaseDetail>, done: string) => {
    const next = await run(call, done);
    if (next) onChange(next);
    return next;
  };

  return {
    busy,
    flash,
    send: (reply: ReplyInput, done: string) => apply(() => visitorApi.reply(n, reply), done),
    /** Sends the files one after the other, as many as there is room for. */
    addPhotos: (files: File[], done: string) =>
      apply(async () => {
        const room = MAX_REPLY_PHOTOS - (detail.reply?.photos.length ?? 0);
        let last: CaseDetail | null = null;
        try {
          for (const file of files.slice(0, Math.max(room, 1))) {
            last = await visitorApi.addReplyPhoto(n, await preparePhoto(file, MOMENT_SIDE));
          }
        } catch (err) {
          // The photos sent before the one that failed are kept: shown.
          if (last) onChange(last);
          throw err;
        }
        if (!last) throw new Error("no photo chosen");
        return last;
      }, done),
    framePhoto: (id: string, crop: Crop) => apply(() => visitorApi.setReplyPhotoCrop(n, id, crop), ""),
    removePhoto: (id: string) => apply(() => visitorApi.deleteReplyPhoto(n, id), ""),
    /** Keeps the picture she made; rejects if it failed, for the caller to say. */
    keepSouvenir: async (picture: Blob, recipe: Recipe) => onChange(await visitorApi.makeSouvenir(n, picture, recipe)),
  };
}

/** What useReply gives: what her reply's pieces call. */
export type ReplyActions = ReturnType<typeof useReply>;
