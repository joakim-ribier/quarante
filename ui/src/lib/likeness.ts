// Telling two files of the same photo apart from others, whatever their size
// or format: a photo sent before originals were kept, and its original found
// again on the phone. Each gets a "difference hash": 64 bits, one per pair of
// neighbouring pixels of a tiny grey copy, set when the left one is brighter.
// Two copies of a photo differ by a few bits, two photos by about half.

/** The tiny copy's size: 9 by 8 pixels give 8 by 8 comparisons. */
export const HASH_WIDTH = 9;
export const HASH_HEIGHT = 8;

/** Bits apart under which two photos are taken for the same. */
export const SAME_PHOTO = 10;

/** The hash of a 9 by 8 grey copy (one brightness per pixel, row by row). */
export function differenceHash(grey: ArrayLike<number>): bigint {
  let hash = 0n;
  for (let y = 0; y < HASH_HEIGHT; y++) {
    for (let x = 0; x < HASH_WIDTH - 1; x++) {
      const i = y * HASH_WIDTH + x;
      hash = (hash << 1n) | (grey[i] > grey[i + 1] ? 1n : 0n);
    }
  }
  return hash;
}

/** How many bits two hashes differ by. */
export function distance(a: bigint, b: bigint): number {
  let n = 0;
  for (let x = a ^ b; x > 0n; x >>= 1n) n += Number(x & 1n);
  return n;
}

/** Something hashed, known by key. */
export interface Hashed<K> {
  key: K;
  hash: bigint;
}

/** A photo and the file found for it, so many bits apart. */
export interface Pair<P, F> {
  photo: P;
  file: F;
  distance: number;
}

/** Pairs each photo with its closest file, under SAME_PHOTO bits apart. A
 *  file may pair with several photos: the same photo sent twice. */
export function pairByLikeness<P, F>(photos: Hashed<P>[], files: Hashed<F>[]): Pair<P, F>[] {
  const pairs: Pair<P, F>[] = [];
  for (const p of photos) {
    let best: Pair<P, F> | null = null;
    for (const f of files) {
      const d = distance(p.hash, f.hash);
      if (d < SAME_PHOTO && (!best || d < best.distance)) best = { photo: p.key, file: f.key, distance: d };
    }
    if (best) pairs.push(best);
  }
  return pairs;
}

/** The hash of a photo the browser can open (a URL or a file); it applies
 *  the photo's orientation, as when it was sent. */
export async function imageHash(src: string | Blob): Promise<bigint> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = await loadDecoded(url);
    // Halfway down first: a big photo drawn straight to 9 pixels skips most.
    const half = drawn(img, 64, 64);
    const tiny = drawn(half, HASH_WIDTH, HASH_HEIGHT);
    const rgba = tiny.getContext("2d")!.getImageData(0, 0, HASH_WIDTH, HASH_HEIGHT).data;
    const grey = new Array<number>(HASH_WIDTH * HASH_HEIGHT);
    for (let i = 0; i < grey.length; i++) {
      grey[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
    }
    return differenceHash(grey);
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}

async function loadDecoded(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

function drawn(from: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(from, 0, 0, width, height);
  return canvas;
}
