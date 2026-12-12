// The catalogue of drawings (src/drawings), as the emojis are for the words: a
// picture for a case when there is no photo, nor idea, of one's own. Each fills
// a polaroid's window (FramedPhoto.css).

// Files of their own, never written in the page: the site's rules let it load
// only those (deploy/quarante.nginx, connect-src).
const FILES = import.meta.glob<string>("../drawings/*.svg", { eager: true, query: "?url&no-inline", import: "default" });

/** In the order they show. Their names are in the translations (drawings.names). */
export const DRAWINGS = [
  "flowers",
  "chocolates",
  "breakfast",
  "dinner",
  "spa",
  "books",
  "cinema",
  "tape",
  "suitcase",
  "voucher",
  "letter",
  "champagne",
] as const;

export type DrawingId = (typeof DRAWINGS)[number];

/** Where its file is. */
export const drawingUrl = (id: DrawingId) => FILES[`../drawings/${id}.svg`];

/** The drawing as a photo picked: sent the same way. */
export async function drawingFile(id: DrawingId): Promise<File> {
  const answer = await fetch(drawingUrl(id));
  if (!answer.ok) throw new Error(`drawing ${id}: ${answer.status}`);
  return new File([await answer.text()], `${id}.svg`, { type: "image/svg+xml" });
}
