// Sending photos in a batch: telling a photo already sent, and summing up
// how it went.

import i18n from "../i18n";

/** How far a batch has gone: photos done, of how many, and how much of the
 *  current one is sent (0 to 1). */
export interface UploadProgress {
  done: number;
  total: number;
  sent: number;
}

/** A batch's progress for its bar: from 0 to 1. */
export const progressShare = ({ done, sent, total }: UploadProgress) => (done + sent) / total;

/** The SHA-256 of a file, in hex: the same photo picked twice has the
 *  same. "" where the browser cannot (outside HTTPS or localhost). */
export async function fileHash(file: Blob): Promise<string> {
  if (!crypto.subtle) return "";
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** How a batch went: photos added, already there, or failed with why. */
export interface UploadOutcome {
  added: number;
  duplicates: number;
  failed: { name: string; reason: string }[];
}

/** The outcome in a few words, for the admin. */
export function uploadReport({ added, duplicates, failed }: UploadOutcome): string {
  const parts: string[] = [];
  if (added > 0) parts.push(i18n.t("upload.added", { count: added }));
  if (duplicates > 0) parts.push(i18n.t("upload.duplicates", { count: duplicates }));
  if (failed.length > 0) {
    const names = failed.map((f) => `${f.name} (${f.reason})`).join(", ");
    parts.push(i18n.t("upload.failed", { count: failed.length, names }));
  }
  return parts.join(" ") || i18n.t("upload.none");
}
