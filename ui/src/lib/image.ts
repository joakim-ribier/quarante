// Reading photos in the browser.

import { photoMeta, type PhotoMeta } from "./exif";
import { fileHash } from "./upload";

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** The largest original the server keeps (gift.MaxOriginalBytes). */
const MAX_ORIGINAL_BYTES = 40 << 20;

/** What the browser read on a photo as picked: its metadata, and the
 *  file's SHA-256 (lib/upload) to tell a photo already sent. */
export type PickedPhoto = PhotoMeta & { source: string };

/** A photo ready to send: shrunk for the pages, as picked for the album at
 *  the end (none when too big to keep), and what was read on it: every
 *  photo sent joins the collage. */
export interface PhotoUpload {
  photo: Blob;
  original?: File;
  meta: PickedPhoto;
}

/** Makes a picked photo ready to send, its longest side at most maxSide px
 *  on the pages; source is its fingerprint, when known already. */
export async function preparePhoto(file: File, maxSide: number, source?: string): Promise<PhotoUpload> {
  // Read on the original: shrinking drops the metadata.
  const [photo, meta, hash] = await Promise.all([shrinkPhoto(file, maxSide), photoMeta(file), source ?? fileHash(file)]);
  const picked = { ...meta, source: hash };
  return file.size <= MAX_ORIGINAL_BYTES ? { photo, original: file, meta: picked } : { photo, meta: picked };
}

/** A phone photo made lighter to send: its longest side at most maxSide
 *  px, as a JPEG. The browser applies the photo's orientation. */
export async function shrinkPhoto(file: File, maxSide: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("export"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
