// What "Mon souvenir" draws with (capturePage): the page's size and
// colours, its photos, polaroids, the kiss and the foot of the page; and
// the strokes of a hand.

import type { Crop, FramedPhoto } from "../api/types";
import i18n, { type Lang } from "../i18n";
import type { Theme } from "./theme";
import { copyright } from "./app";
import { clampCrop, photoLayout } from "./frame";
import { shortDate } from "./format";
import { loadImage } from "./image";
import { CREASES, KISS_BOX, LOWER_LIP, UPPER_LIP } from "./kiss";
import { PHOTO_ASPECT, standInColors } from "./look";

export interface CaptureInput {
  n: number;
  /** YYYY-MM-DD, or empty. */
  date: string;
  title: string;
  message: string;
  sender: string;
  recipient: string;
  /** The birthday the calendar starts on (YYYY-MM-DD). */
  birthday: string;
  photo?: string;
  /** How photo is framed; centred without. */
  photoCrop?: Crop;
  openedAt?: string;
  /** What she wrote on the gift's polaroid; empty, its band blank. */
  giftCaption: string;
  /** The memories beside the gift, slot by slot (BESIDE_SLOTS); null
   *  leaves a slot empty. */
  beside: (FramedPhoto | null)[];
  /** Her word on the gift, written on the mat under the page; empty, none
   *  (she may keep it off the picture). */
  word: string;
  /** The day the picture is made (YYYY-MM-DD), pencilled under the page. */
  madeOn: string;
  /** Her language: the picture's words are in it, whoever draws it. */
  lang: Lang;
}

/** A box on the picture, in fractions of its width and height (0 to 1). */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The photos of the page, loaded: the gift's (null: its stand-in), and the
 *  memories beside, slot by slot (null: an empty slot). */
export interface PagePhotos {
  gift: HTMLImageElement | null;
  beside: ({ memory: FramedPhoto; img: HTMLImageElement } | null)[];
}

/** Draws a whole page; returns where its memory slots are. */
export type DrawPage = (ctx: CanvasRenderingContext2D, c: Colors, input: CaptureInput, photos: PagePhotos) => Box[];

/** The picture's size as drawn; its pixels are PIXELS times as many each
 *  way, for its photos to stay sharp once zoomed in or printed. */
export const WIDTH = 1080;
export const HEIGHT = 1350;
export const PIXELS = 2;

export interface Colors {
  paper: string;
  card: string;
  ink: string;
  accent: string;
  postit: string;
  mustard: string;
  /** r, g, b: what casts the shadows. */
  shadow: string;
  /** r, g, b: the pencil's grey (dots, hatches). */
  graphite: string;
  /** How a print (the kiss, a stamp) takes on the paper: multiplied by day, laid
   *  over at night (it would turn black). */
  printBlend: GlobalCompositeOperation;
}

/** The page's colours in this style, by day or at night, whatever the
 *  page shows (the accent is the admin's): read off an element set in it. */
export function pageColors(theme: Theme): Colors {
  const probe = document.createElement("span");
  probe.dataset.theme = theme;
  document.body.append(probe);
  const css = getComputedStyle(probe);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const colors = {
    paper: v("--paper"),
    card: v("--card"),
    ink: v("--ink"),
    accent: v("--accent"),
    postit: v("--postit"),
    mustard: v("--mustard"),
    shadow: v("--shadow"),
    graphite: v("--graphite"),
    printBlend: v("--print-blend") === "multiply" ? "multiply" : "source-over",
  } satisfies Colors;
  probe.remove();
  return colors;
}

/** A photo, or null when there is none or it cannot load. */
export async function tryLoad(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    return await loadImage(src);
  } catch {
    return null;
  }
}

/** The notebook's dotted paper, in its colour. */
export function drawPaper(ctx: CanvasRenderingContext2D, c: Colors) {
  ctx.fillStyle = c.paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = `rgba(${c.graphite}, 0.22)`;
  for (let y = 15; y < HEIGHT; y += 30) {
    for (let x = 15; x < WIDTH; x += 30) {
      ctx.beginPath();
      ctx.arc(x, y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A warm lamp over the desk: the corners in its shade.
  const light = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.45, HEIGHT * 0.3, WIDTH / 2, HEIGHT * 0.45, HEIGHT * 0.8);
  light.addColorStop(0, "rgba(255, 248, 230, 0)");
  light.addColorStop(1, `rgba(${c.shadow}, 0.16)`);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export interface PolaroidSpot {
  x: number;
  y: number;
  width: number;
  turn: number;
  tape: string;
  caption?: string;
}

export type DrawPhoto = (x: number, y: number, w: number, h: number) => void;

/** A taped polaroid drawn by hand, centred on (x, y), turned by turn
 *  degrees; drawPhoto fills its window. Proportions are the page's (.memory, .polaroid).
 *  Returns where its top-left corner landed. */
export function drawPolaroid(ctx: CanvasRenderingContext2D, c: Colors, spot: PolaroidSpot, drawPhoto: DrawPhoto): Point {
  const { pad, photoW, photoH, bottom, height } = polaroidSize(spot.width);
  const left = -spot.width / 2;
  const top = -height / 2;

  const frame = { x: left, y: top, w: spot.width, h: height };
  const window = { x: left + pad, y: top + pad, w: photoW, h: photoH };
  const seed = spot.width + spot.turn * 7;

  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.rotate((spot.turn * Math.PI) / 180);
  drawSketchedCard(ctx, c, frame, seed);

  ctx.save();
  handBox(ctx, window, seeded(seed + 1), 4);
  ctx.clip();
  drawPhoto(window.x, window.y, window.w, window.h);
  ctx.restore();
  sketchRect(ctx, window.x, window.y, window.w, window.h, { color: c.ink, width: 2, seed: seed + 2, alpha: 0.85 });

  if (spot.caption) {
    ctx.fillStyle = c.ink;
    ctx.font = `700 ${Math.round(spot.width * 0.085)}px "Caveat"`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    // One line, centred: a caption too long for the band ends with an ellipsis.
    ctx.fillText(wrap(ctx, spot.caption, photoW - 8, 1)[0], 0, top + pad + photoH + bottom / 2);
  }

  // The tape across the top edge, a little askew.
  ctx.rotate(-0.04);
  const strip = { x: -spot.width * 0.17, y: top - spot.width * 0.05, w: spot.width * 0.34, h: spot.width * 0.1 };
  hatch(ctx, strip.x, strip.y, strip.w, strip.h, { color: spot.tape, width: 3, gap: 6, seed: seed + 3 });
  sketchRect(ctx, strip.x, strip.y, strip.w, strip.h, { color: c.ink, width: 1.6, seed: seed + 4, alpha: 0.7 });
  ctx.restore();

  const a = (spot.turn * Math.PI) / 180;
  return { x: spot.x + left * Math.cos(a) - top * Math.sin(a), y: spot.y + left * Math.sin(a) + top * Math.cos(a) };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A polaroid's card drawn by hand: no shadow but a pencil's, hatched along
 *  its right and bottom edges; the card's paper inside an inked outline. */
function drawSketchedCard(ctx: CanvasRenderingContext2D, c: Colors, f: Rect, seed: number) {
  const depth = Math.max(8, f.w * 0.03);
  const shade = { color: `rgba(${c.graphite}, 0.4)`, width: 1.4, gap: 6, seed };
  hatch(ctx, f.x + f.w, f.y + depth, depth, f.h, shade);
  hatch(ctx, f.x + depth, f.y + f.h, f.w - depth, depth, { ...shade, seed: seed + 9 });
  ctx.save();
  handBox(ctx, f, seeded(seed), 5);
  ctx.fillStyle = c.card;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.restore();
  sketchRect(ctx, f.x, f.y, f.w, f.h, { color: c.ink, width: 3, seed: seed + 5 });
}

/** A polaroid's measures, width px wide: its margin, its photo's window,
 *  its bottom band (as tall written or blank, as a real one) and its whole
 *  height. */
export function polaroidSize(width: number) {
  const pad = width * 0.053;
  const photoW = width - 2 * pad;
  const photoH = photoW / PHOTO_ASPECT;
  const bottom = width * 0.2;
  return { pad, photoW, photoH, bottom, height: pad + photoH + bottom };
}

export interface Point {
  x: number;
  y: number;
}

/** A whole photo framed in a window by its crop, as FramedPhoto lays it. */
export function drawFramed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, crop: Crop, x: number, y: number, w: number, h: number) {
  const natural = { width: img.naturalWidth, height: img.naturalHeight };
  const l = photoLayout(clampCrop(crop, natural, PHOTO_ASPECT), natural, PHOTO_ASPECT);
  ctx.save();
  ctx.translate(x + w * l.centerX, y + h * l.centerY);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.drawImage(img, (-w * l.width) / 2, (-h * l.height) / 2, w * l.width, h * l.height);
  ctx.restore();
}

/** The case's stand-in photo when it has none: its gradient. */
export function drawStandIn(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, w: number, h: number) {
  const [a, b, c] = standInColors(n);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, a);
  g.addColorStop(0.55, b);
  g.addColorStop(1, c);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Lines of text no wider than width, breaking between words; past
 *  maxLines, the last ends with an ellipsis. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    // Broken at spaces, never at a no-break one (French punctuation's).
    for (const word of paragraph.split(/[^\S\u00a0\u202f]+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] += "…";
  return kept;
}

/** The lipstick kiss (lib/kiss), patchy like a print: grain bitten out of
 *  the ink, then the creases. Centred on (x, y), width px wide. */
export function drawKiss(ctx: CanvasRenderingContext2D, c: Colors, x: number, y: number, width: number) {
  // Printed at the picture's pixels, drawn back at its size.
  const scale = (width * PIXELS) / KISS_BOX.width;
  const print = document.createElement("canvas");
  print.width = Math.ceil(width * PIXELS);
  print.height = Math.ceil(KISS_BOX.height * scale);
  const p = print.getContext("2d");
  if (!p) return;
  p.scale(scale, scale);
  p.fillStyle = c.accent;
  p.fill(new Path2D(UPPER_LIP));
  p.fill(new Path2D(LOWER_LIP));
  // The grain: the same speckles on every capture.
  p.globalCompositeOperation = "destination-out";
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) {
    p.beginPath();
    p.arc(random() * KISS_BOX.width, random() * KISS_BOX.height, random() * 0.9 + 0.2, 0, Math.PI * 2);
    p.fill();
  }
  p.globalCompositeOperation = "source-over";
  p.strokeStyle = "rgba(251, 246, 234, 0.55)";
  p.lineWidth = 1.1;
  p.lineCap = "round";
  for (const d of CREASES) p.stroke(new Path2D(d));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-14 * Math.PI) / 180);
  ctx.globalAlpha = 0.85;
  ctx.globalCompositeOperation = c.printBlend;
  const [w, h] = [print.width / PIXELS, print.height / PIXELS];
  ctx.drawImage(print, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** The foot of the page: where it comes from on the left (the site the
 *  page is served from), for whom and since when on the right. */
export function drawFooter(ctx: CanvasRenderingContext2D, c: Colors, input: CaptureInput) {
  const y = HEIGHT - 42;
  const margin = 60;
  const { recipient, birthday, lang } = input;
  const forWhom = [recipient && i18n.t("for", { lng: lang, name: recipient }), birthday && shortDate(birthday, true, lang)]
    .filter(Boolean)
    .join(" · ");
  ctx.save();
  ctx.fillStyle = c.ink;
  ctx.globalAlpha = 0.6;
  ctx.font = '400 20px "Special Elite"';
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(copyright(), margin, y);
  ctx.textAlign = "right";
  ctx.fillText(forWhom.toUpperCase(), WIDTH - margin, y);
  ctx.restore();
}

// The strokes of a hand: never quite straight, gone over twice, the same
// on every capture of a page (seeded).

/** A pseudo-random sequence from seed, 0 to 1: the same seed, the same
 *  strokes. */
function seeded(seed: number): () => number {
  let s = (Math.abs(Math.round(seed * 9301)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export interface Stroke {
  color: string;
  width: number;
  seed: number;
  alpha?: number;
}

/** A line through points drawn by hand: each piece bends a little, the
 *  ends overshoot. */
function handLine(ctx: CanvasRenderingContext2D, points: Point[], random: () => number, bend: number) {
  handPath(ctx, points, random, bend);
  ctx.stroke();
}

/** The path of a line through points drawn by hand (handLine). */
function handPath(ctx: CanvasRenderingContext2D, points: Point[], random: () => number, bend: number) {
  const jitter = () => (random() - 0.5) * bend;
  ctx.beginPath();
  ctx.moveTo(points[0].x + jitter(), points[0].y + jitter());
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    ctx.quadraticCurveTo((a.x + b.x) / 2 + jitter(), (a.y + b.y) / 2 + jitter(), b.x + jitter(), b.y + jitter());
  }
}

/** A box's closed path, its sides bent by hand: to fill or clip. */
function handBox(ctx: CanvasRenderingContext2D, r: Rect, random: () => number, bend: number) {
  handPath(
    ctx,
    [
      { x: r.x, y: r.y },
      { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h },
      { x: r.x, y: r.y + r.h },
      { x: r.x, y: r.y },
    ],
    random,
    bend,
  );
  ctx.closePath();
}

/** A box outlined by hand: a firm stroke, then a lighter one a little off,
 *  as a pen going over its line again (drawn.css draws the page's so). */
export function sketchRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke: Stroke) {
  const random = seeded(stroke.seed);
  const corners = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = stroke.alpha ?? 1;
  ctx.lineWidth = stroke.width;
  handLine(ctx, [...corners, { x: x + 6, y: y - 1 }], random, 5);
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = stroke.width * 0.6;
  const off = corners.map((p) => ({ x: p.x + (random() - 0.5) * 6, y: p.y + (random() - 0.5) * 6 }));
  handLine(ctx, [...off, off[0]], random, 7);
  ctx.restore();
}

/** An ellipse circled by hand around (cx, cy), going on past its start. */
export function sketchEllipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, stroke: Stroke) {
  const random = seeded(stroke.seed);
  const start = random() * Math.PI * 2;
  const points: Point[] = [];
  for (let i = 0; i <= 44; i++) {
    const a = start + (i / 38) * Math.PI * 2;
    const r = 1 + (random() - 0.5) * 0.04;
    points.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r });
  }
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.lineCap = "round";
  ctx.globalAlpha = stroke.alpha ?? 1;
  ctx.lineWidth = stroke.width;
  handLine(ctx, points, random, Math.min(3, Math.min(rx, ry) * 0.03));
  ctx.restore();
}

/** A box coloured in with a pencil: slanted strokes, a little irregular. */
export function hatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stroke: Stroke & { gap: number }) {
  const random = seeded(stroke.seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = "round";
  ctx.globalAlpha = stroke.alpha ?? 1;
  for (let i = -h; i < w + h; i += stroke.gap) {
    const wobble = (random() - 0.5) * stroke.gap * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + i + wobble, y + h + 2);
    ctx.lineTo(x + i + h * 0.55 + wobble, y - 2);
    ctx.stroke();
  }
  ctx.restore();
}
