// "Mon souvenir" mounted as a print: its page, drawn first on its own
// canvas, under a mat in a frame, numbered and dated in pencil on the mat
// close under the page, signed across, as a print of a limited run. Her
// word on the gift, if she wrote one, is written on the mat below them,
// signed with her name, in the room the mat always keeps for it: with or
// without, the page, the number and the signature stay put.
// The frame is drawn by hand, its moulding hatched in pencil, in both looks
// of her pages.

import { CASE_COUNT } from "./app";
import { shortDate } from "./format";
import { type Box, type CaptureInput, type Colors, HEIGHT, hatch, sketchRect, WIDTH, wrap } from "./captureKit";

/** A box on the picture, in px. */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The frame's moulding, the mat's margins (its bottom one the widest, as
 *  a framer cuts it, with room for her word), in px. */
const MOULDING = 34;
const MAT = { side: 100, top: 76 };
/** How far the window's inked edge lies outside the page, in px. */
const WINDOW_LINE = 6;
/** The pencil's number, date and signature: this far under the page, as a
 *  printer signs, in px. The date goes smaller, after the number. */
const PENCIL_UNDER = 44;
/** How far under the pencil's line its letters end, in px. */
const PENCIL_LOW = 17;
/** Her word, in ink, centred across and down the mat left under the
 *  signature. It keeps one line, smaller as it is longer down to its least
 *  size; longer still, two smaller lines around it. */
const WORD = { sizes: [44, 34] as const, twoLines: { size: 30, lineHeight: 32 } };

/** Mounts page on ctx; returns the page's boxes (memory slots) as they lie
 *  on the picture. */
export function drawMount(ctx: CanvasRenderingContext2D, c: Colors, page: HTMLCanvasElement, input: CaptureInput, boxes: Box[]): Box[] {
  const mat = { x: MOULDING, y: MOULDING, w: WIDTH - 2 * MOULDING, h: HEIGHT - 2 * MOULDING };
  // The window: the page at its own proportions, the room left under it.
  const w = mat.w - 2 * MAT.side;
  const win = { x: mat.x + MAT.side, y: mat.y + MAT.top, w, h: (w * HEIGHT) / WIDTH };

  drawFrame(ctx, c, mat, win, page, input.n);

  // Numbered and dated, signed, in pencil close under the window, lined
  // up with its inked edge.
  const y = win.y + win.h + PENCIL_UNDER;
  const left = win.x - WINDOW_LINE;
  const right = win.x + win.w + WINDOW_LINE;
  ctx.save();
  // Small and light: the pencil stays discreet.
  ctx.fillStyle = `rgba(${c.graphite}, 0.6)`;
  ctx.textBaseline = "middle";
  ctx.font = '500 32px "Caveat"';
  const number = `${input.n}/${CASE_COUNT}`;
  ctx.fillText(number, left, y);
  const after = left + ctx.measureText(number).width;
  ctx.font = '500 24px "Caveat"';
  ctx.fillText(`·  ${shortDate(input.madeOn, true, input.lang)}`, after + 12, y + 2);
  ctx.font = '500 32px "Caveat"';
  ctx.textAlign = "right";
  ctx.fillText(input.sender, right, y);
  ctx.restore();

  if (input.word) {
    const signedBy = input.recipient ? `\u00a0—\u00a0${input.recipient}` : "";
    const top = y + PENCIL_LOW;
    drawWord(ctx, c, input.word, signedBy, win.x + win.w / 2, (top + mat.y + mat.h) / 2, win.w);
  }

  return boxes.map((b) => ({
    left: (win.x + b.left * win.w) / WIDTH,
    top: (win.y + b.top * win.h) / HEIGHT,
    width: (b.width * win.w) / WIDTH,
    height: (b.height * win.h) / HEIGHT,
  }));
}

/** Her word in quotes, signed after (held to its end), centred on (x, y),
 *  within width: one line as big as it fits (WORD), or two smaller ones. */
function drawWord(ctx: CanvasRenderingContext2D, c: Colors, word: string, signedBy: string, x: number, y: number, width: number) {
  const text = `«\u00a0${tieFrenchPunctuation(word)}\u00a0»${signedBy}`;
  ctx.save();
  ctx.fillStyle = c.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const [biggest, smallest] = WORD.sizes;
  for (let size = biggest; size >= smallest; size -= 2) {
    ctx.font = `500 ${size}px "Caveat"`;
    if (ctx.measureText(text).width <= width) {
      ctx.fillText(text, x, y);
      ctx.restore();
      return;
    }
  }
  const { size, lineHeight } = WORD.twoLines;
  ctx.font = `500 ${size}px "Caveat"`;
  const lines = wrap(ctx, text, width, 2);
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * lineHeight));
  ctx.restore();
}

/** Her word with its "!", "?", ":", ";" and "»" held to the word before
 *  (and "«" to the one after), as French sets them: no line starts with one. */
function tieFrenchPunctuation(text: string): string {
  return text.replace(/ +([!?:;»])/g, "\u00a0$1").replace(/« +/g, "«\u00a0");
}

/** The frame drawn by hand: the moulding between two inked lines, hatched
 *  in pencil; the window's edge inked, gone over twice. */
function drawFrame(ctx: CanvasRenderingContext2D, c: Colors, mat: Rect, win: Rect, page: HTMLCanvasElement, n: number) {
  ctx.fillStyle = c.card;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const pencil = { color: `rgb(${c.graphite})`, width: 2.2, gap: 8, alpha: 0.5 };
  hatch(ctx, 0, 0, WIDTH, MOULDING, { ...pencil, seed: n + 1 });
  hatch(ctx, 0, HEIGHT - MOULDING, WIDTH, MOULDING, { ...pencil, seed: n + 2 });
  hatch(ctx, 0, MOULDING, MOULDING, HEIGHT - 2 * MOULDING, { ...pencil, seed: n + 3 });
  hatch(ctx, WIDTH - MOULDING, MOULDING, MOULDING, HEIGHT - 2 * MOULDING, { ...pencil, seed: n + 4 });
  const ink = { color: c.ink, width: 3 };
  sketchRect(ctx, 8, 8, WIDTH - 16, HEIGHT - 16, { ...ink, seed: n + 5 });
  sketchRect(ctx, mat.x, mat.y, mat.w, mat.h, { ...ink, seed: n + 6 });

  ctx.drawImage(page, win.x, win.y, win.w, win.h);
  sketchRect(ctx, win.x - WINDOW_LINE, win.y - WINDOW_LINE, win.w + 2 * WINDOW_LINE, win.h + 2 * WINDOW_LINE, {
    ...ink,
    width: 2.4,
    seed: n + 7,
  });
}
