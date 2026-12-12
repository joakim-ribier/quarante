// How the admin reads a case's status.

import type { AdminCase } from "../api/types";
import i18n from "../i18n";
import { dayAndTime } from "./format";

type Filled = Partial<Pick<AdminCase, "title" | "photo" | "message">>;

/** Whether nothing is written in a case yet: no title, photo or message. */
export function isEmptyCase(c: Filled): boolean {
  return !c.title && !c.photo && !c.message?.trim();
}

/** What a case holds, in a few words: "photo, message, sa réponse (2 photos)". */
export function caseContents(c: Pick<AdminCase, "photo" | "message" | "reply">): string {
  const replyPhotos = c.reply?.photos.length ?? 0;
  const reply = c.reply && (replyPhotos > 0 ? i18n.t("status.replyPhotos", { count: replyPhotos }) : i18n.t("status.reply"));
  return [c.photo && i18n.t("status.photo"), c.message.trim() && i18n.t("status.message"), reply].filter(Boolean).join(", ");
}

export function statusLabel(c: Pick<AdminCase, "status" | "openedAt"> & Filled): string {
  const isEmpty = isEmptyCase(c);
  switch (c.status) {
    case "open":
      return c.openedAt ? i18n.t("status.openedOn", { date: dayAndTime(c.openedAt) }) : i18n.t("status.opened");
    case "ready":
      return i18n.t("status.ready");
    case "late":
      return i18n.t(isEmpty ? "status.lateEmpty" : "status.late");
    case "waiting":
      return i18n.t("status.waiting");
    case "todo":
      return i18n.t(isEmpty ? "status.empty" : "status.todo");
  }
}
