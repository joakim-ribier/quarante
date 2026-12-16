// "Mon souvenir": a page of a scrapbook. The gift's title as the page's
// heading, highlighted in yellow pencil, its number circled in red and its
// day written out; a round rubber stamp; the gift's big polaroid and the
// memories scattered around it; the word of the gift written on the page
// itself, signed and kissed; a few doodles; its polaroids drawn by hand.
// In the page's colours, by day or at night (pageColors).

import i18n from "../i18n";
import { APP_NAME } from "./app";
import {
  type Box,
  type CaptureInput,
  type Colors,
  type DrawPage,
  drawFooter,
  drawFramed,
  drawKiss,
  drawPaper,
  drawPolaroid,
  drawStandIn,
  HEIGHT,
  hatch,
  polaroidSize,
  sketchEllipse,
  WIDTH,
  wrap,
} from "./captureKit";
import { DOODLES, type DoodleKind } from "./doodles";
import { CENTERED } from "./frame";
import { fullDate } from "./format";
import { memoryCaption, tape } from "./look";

/** The gift's polaroid: under the heading, left of the memories, or in the
 *  middle alone. */
const GIFT = { top: 300, width: 540, turn: -3, x: 360 };
/** The memories, scattered: right of the gift, then under it on the left. */
const BESIDE = [
  { x: 862, y: 425, width: 290, turn: 7 },
  { x: 795, y: 790, width: 290, turn: -6 },
  { x: 200, y: 1085, width: 260, turn: -8 },
];
/** The word of the gift, written under the polaroids: right of the last
 *  memory, or across the page without it. */
const LETTER = { top: 975, right: 1010, left: 375, leftAlone: 130, turn: -1.5 };
const LETTER_FONT = '500 54px "Caveat"';
const LETTER_LINES = { lineHeight: 62, maxLines: 3 };
/** The heading: the gift's title, as wide as the room before the stamp; on
 *  one line as big as it fits, else on two, smaller; its day under it. */
const TITLE = { x: 215, baseline: 160, maxWidth: 630, sizes: [128, 64] as const, twoLines: [64, 48] as const, dayGap: 64 };
/** The doodles: in the margins and the gaps, clear of the rest. */
const SCATTERED: { kind: DoodleKind; x: number; y: number; size: number; turn: number; isRed?: boolean }[] = [
  { kind: "spiral", x: 72, y: 262, size: 54, turn: 0 },
  { kind: "star", x: 668, y: 262, size: 34, turn: -8, isRed: true },
  { kind: "heart", x: 1026, y: 615, size: 34, turn: 10, isRed: true },
  { kind: "sparkle", x: 1032, y: 978, size: 30, turn: 0 },
];

export const drawCapturePage: DrawPage = (ctx, colors, input, photos) => {
  drawPaper(ctx, colors);
  drawHeading(ctx, colors, input);
  drawRoundStamp(ctx, colors, input, 945, 140);
  SCATTERED.forEach((d) => drawDoodle(ctx, d.isRed ? colors.accent : colors.ink, d));

  photos.beside.forEach((b, i) => {
    if (!b) return;
    const spot = { ...BESIDE[i], tape: tape(i + 2), caption: memoryCaption(b.memory) };
    drawPolaroid(ctx, colors, spot, (x, y, w, h) => drawFramed(ctx, b.img, b.memory.crop, x, y, w, h));
  });

  const isAlone = photos.beside.every((b) => b === null);
  // Its band blank unless she writes on it: the title heads the page
  // already, the sender signs the word.
  const giftHeight = polaroidSize(GIFT.width).height;
  const giftSpot = {
    ...GIFT,
    x: isAlone ? WIDTH / 2 : GIFT.x,
    y: GIFT.top + giftHeight / 2,
    tape: tape(input.n + 1),
    caption: input.giftCaption,
  };
  const { gift } = photos;
  drawPolaroid(ctx, colors, giftSpot, (x, y, w, h) =>
    gift ? drawFramed(ctx, gift, input.photoCrop ?? CENTERED, x, y, w, h) : drawStandIn(ctx, input.n, x, y, w, h),
  );

  drawWords(ctx, colors, input, photos.beside[2] ? LETTER.left : LETTER.leftAlone);
  drawFooter(ctx, colors, input);

  // A slot's box: its polaroid upright, at its place on the page.
  return BESIDE.map(({ x, y, width }): Box => {
    const { height } = polaroidSize(width);
    return { left: (x - width / 2) / WIDTH, top: (y - height / 2) / HEIGHT, width: width / WIDTH, height: height / HEIGHT };
  });
};

/** The number circled in red, the gift's title highlighted in yellow
 *  pencil, its day written out under it. */
function drawHeading(ctx: CanvasRenderingContext2D, c: Colors, input: CaptureInput) {
  const t = i18n.getFixedT(input.lang);
  sketchEllipse(ctx, 128, 112, 56, 46, { color: c.accent, width: 4, seed: input.n });
  ctx.save();
  ctx.translate(128, 114);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.fillStyle = c.accent;
  ctx.font = '700 58px "Caveat"';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(t("capture.number", { n: input.n }), 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(TITLE.x, TITLE.baseline);
  ctx.rotate((-2 * Math.PI) / 180);
  const title = input.title || t("case", { n: input.n });
  const { size, lines } = fitTitle(ctx, title);
  ctx.font = `700 ${size}px "Caveat"`;
  const lineHeight = size * 0.95;
  // Two lines rise above the one's baseline: the day stays clear of the gift.
  const first = -(lines.length - 1) * lineHeight;
  ctx.fillStyle = c.ink;
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => {
    const y = first + i * lineHeight;
    const width = ctx.measureText(line).width;
    hatch(ctx, -10, y - size * 0.42, width + 20, size * 0.46, { color: c.mustard, width: 5, gap: 9, seed: input.n + i, alpha: 0.75 });
    ctx.fillStyle = c.ink;
    ctx.fillText(line, 0, y);
  });
  if (input.date) {
    ctx.globalAlpha = 0.85;
    ctx.font = '500 46px "Caveat"';
    ctx.fillText(fullDate(input.date, input.lang), 12, TITLE.dayGap);
  }
  ctx.restore();
}

/** The heading's size and lines: one line as big as the title fits; else
 *  two, as big as they fit; else two at their floor, the second ending with
 *  an ellipsis. */
function fitTitle(ctx: CanvasRenderingContext2D, title: string): { size: number; lines: string[] } {
  const fits = (size: number, maxLines: number) => {
    ctx.font = `700 ${size}px "Caveat"`;
    const lines = wrap(ctx, title, TITLE.maxWidth, maxLines + 1);
    return lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= TITLE.maxWidth) ? lines : null;
  };
  for (let size = TITLE.sizes[0]; size >= TITLE.sizes[1]; size -= 4) {
    const lines = fits(size, 1);
    if (lines) return { size, lines };
  }
  for (let size = TITLE.twoLines[0]; size > TITLE.twoLines[1]; size -= 4) {
    const lines = fits(size, 2);
    if (lines) return { size, lines };
  }
  const size = TITLE.twoLines[1];
  ctx.font = `700 ${size}px "Caveat"`;
  return { size, lines: wrap(ctx, title, TITLE.maxWidth, 2) };
}

/** A round rubber stamp in red ink, a little turned: the calendar's name
 *  around the top, for whom around the bottom, a heart in the middle. */
function drawRoundStamp(ctx: CanvasRenderingContext2D, c: Colors, input: CaptureInput, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((12 * Math.PI) / 180);
  ctx.globalAlpha = 0.85;
  ctx.globalCompositeOperation = c.printBlend;
  sketchEllipse(ctx, 0, 0, 68, 68, { color: c.accent, width: 4, seed: input.n + 40 });
  sketchEllipse(ctx, 0, 0, 55, 55, { color: c.accent, width: 1.6, seed: input.n + 41 });
  ctx.fillStyle = c.accent;
  ctx.font = '400 15px "Special Elite"';
  arcText(ctx, APP_NAME.toUpperCase(), 44, true);
  if (input.recipient) arcText(ctx, i18n.t("for", { lng: input.lang, name: input.recipient }).toUpperCase(), 48, false);
  drawDoodle(ctx, c.accent, { kind: "heart", x: 0, y: 2, size: 46, turn: 0 }, 2.4);
  ctx.restore();
}

/** Letters around a circle of radius r: over its top, read left to right,
 *  or under its bottom. */
function arcText(ctx: CanvasRenderingContext2D, text: string, r: number, isTop: boolean) {
  const spacing = 3;
  const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let angle = -total / 2 / r;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...text].forEach((ch, i) => {
    const a = angle + (widths[i] - spacing) / 2 / r;
    ctx.save();
    if (isTop) {
      ctx.rotate(a);
      ctx.fillText(ch, 0, -r);
    } else {
      ctx.rotate(-a);
      ctx.fillText(ch, 0, r);
    }
    ctx.restore();
    angle += widths[i] / r;
  });
  ctx.restore();
}

/** The word of the gift, written on the page from left: the message, the
 *  sender's name in red and a kiss. */
function drawWords(ctx: CanvasRenderingContext2D, c: Colors, input: CaptureInput, left: number) {
  const width = LETTER.right - left;
  ctx.save();
  ctx.translate(left, LETTER.top);
  ctx.rotate((LETTER.turn * Math.PI) / 180);
  ctx.textBaseline = "alphabetic";
  let y = 0;

  ctx.font = LETTER_FONT;
  const lines = input.message ? wrap(ctx, input.message, width, LETTER_LINES.maxLines) : [];
  if (lines.length > 0) {
    ctx.fillStyle = c.accent;
    ctx.font = '700 84px "Caveat"';
    ctx.fillText("“", -38, y + 62);
    ctx.fillStyle = c.ink;
    ctx.font = LETTER_FONT;
    lines.forEach((line) => {
      y += LETTER_LINES.lineHeight;
      ctx.fillText(line, 0, y);
    });
  }

  y += 74;
  ctx.fillStyle = c.accent;
  ctx.font = '700 66px "Caveat"';
  ctx.textAlign = "right";
  const signRight = width - 130;
  ctx.fillText(input.sender, signRight, y);
  drawKiss(ctx, c, signRight + 72, y - 22, 110);
  ctx.restore();
}

/** One of the page's doodles (lib/doodles), in ink, at its place. */
function drawDoodle(ctx: CanvasRenderingContext2D, color: string, d: Omit<(typeof SCATTERED)[number], "isRed">, weight = 1.8) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate((d.turn * Math.PI) / 180);
  ctx.scale(d.size / 24, d.size / 24);
  ctx.translate(-12, -12);
  ctx.strokeStyle = color;
  ctx.globalAlpha *= 0.7;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(DOODLES[d.kind]));
  ctx.restore();
}
