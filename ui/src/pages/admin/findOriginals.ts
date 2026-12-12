// Finding, among files picked on the phone or computer, the originals of
// photos sent before they were kept. A photo of the collage recorded its
// original's fingerprint: found exactly. The others are found by likeness
// (lib/likeness), then shown to the admin to confirm. One file may be the
// original of several photos: the same photo sent twice, before photos were
// kept once.

import type { LibraryPhoto } from "../../api/types";
import { imageHash, pairByLikeness, type Hashed } from "../../lib/likeness";
import { fileHash } from "../../lib/upload";

/** A photo, and the file taken for its original. */
export interface Proposal {
  photo: LibraryPhoto;
  file: File;
  /** Same fingerprint: the very file sent. Else only alike. */
  isExact: boolean;
}

export interface Found {
  proposals: Proposal[];
  /** Files the browser could not open to compare (HEIC outside Safari). */
  unread: string[];
}

/** Looks for the originals of missing among files; onStep tells how far
 *  it has gone (0 to 1). */
export async function findOriginals(missing: LibraryPhoto[], files: File[], onStep: (done: number) => void): Promise<Found> {
  const proposals: Proposal[] = [];
  const unread: string[] = [];
  const total = files.length * 2 + missing.length;
  let steps = 0;
  const step = () => onStep(++steps / total);

  for (const file of files) {
    const source = await fileHash(file);
    const photo = missing.find((p) => p.source && p.source === source);
    if (photo) proposals.push({ photo, file, isExact: true });
    step();
  }

  const others = missing.filter((p) => !proposals.some((x) => x.photo === p));
  const photoHashes = await hashAll(others, (p) => p.url, step);
  const fileHashes = await hashAll(
    files,
    (f) => f,
    step,
    (f) => {
      // An exact one needs no likeness: only the others are unread.
      if (!proposals.some((x) => x.file === f)) unread.push(f.name);
    },
  );

  for (const { photo, file } of pairByLikeness(photoHashes, fileHashes)) proposals.push({ photo, file, isExact: false });

  return { proposals, unread };
}

/** The hashes of items the browser can open, one after the other. */
async function hashAll<T>(
  items: T[],
  src: (item: T) => string | Blob,
  onDone: () => void,
  onUnread?: (item: T) => void,
): Promise<Hashed<T>[]> {
  const out: Hashed<T>[] = [];
  for (const item of items) {
    try {
      out.push({ key: item, hash: await imageHash(src(item)) });
    } catch {
      onUnread?.(item);
    }
    onDone();
  }
  return out;
}
