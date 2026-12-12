// The notebook's frame around a photo, as the catalogue's drawings have: a dotted
// page, a card cut by hand, hearts at its corners. Drawn the same on the preview
// (components/PaperFrame) and in the picture sent.

import type { Crop } from "../api/types";
import { drawFramed } from "./captureKit";
import { loadImage } from "./image";
import { PHOTO_ASPECT } from "./look";

/** The size the frame is drawn at; the picture's is SCALE times larger. */
const WIDTH = 920;
const HEIGHT = WIDTH / PHOTO_ASPECT;
const SCALE = 1.5;

export const FRAMED_WIDTH = WIDTH * SCALE;
export const FRAMED_HEIGHT = Math.round(HEIGHT * SCALE);

/** The photo's part of the width and of the height, in the middle. */
export const PHOTO_PART = 0.88;

const INK = "#23283f";
/** The card's edges wave: they stay over the photo's. */
const MARGIN_X = (WIDTH * (1 - PHOTO_PART)) / 2 + 7;
const MARGIN_Y = (HEIGHT * (1 - PHOTO_PART)) / 2 + 7;

/** Where each heart is, how big, its colour, how turned. */
const HEARTS: [x: number, y: number, size: number, color: string, turn: number][] = [
  [56, 116, 20, "#f4b6c2", -0.2],
  [862, 70, 26, "#c4402f", 0.15],
  [64, 803, 22, "#f2cf66", 0.12],
  [860, 777, 19, "#9fd3c1", -0.15],
];

/** The photo at url framed by crop, in the notebook's frame. */
export async function framedPicture(url: string, crop: Crop): Promise<File> {
  const photo = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = FRAMED_WIDTH;
  canvas.height = FRAMED_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  const width = FRAMED_WIDTH * PHOTO_PART;
  const height = FRAMED_HEIGHT * PHOTO_PART;
  const [x, y] = [(FRAMED_WIDTH - width) / 2, (FRAMED_HEIGHT - height) / 2];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  drawFramed(ctx, photo, crop, x, y, width, height);
  ctx.restore();
  paintPaperFrame(ctx);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(new File([b], "framed.png", { type: b.type })) : reject(new Error("export")))),
  );
}

/** Paints the frame alone, see-through where the photo is. */
export function paintPaperFrame(ctx: CanvasRenderingContext2D) {
  const card = handCutCard();
  const around = new Path2D();
  around.rect(0, 0, WIDTH, HEIGHT);
  around.addPath(card);

  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;

  ctx.save();
  ctx.clip(around, "evenodd");
  ctx.fillStyle = "#f5eede";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "rgba(60, 50, 30, 0.2)";
  for (let y = 15; y < HEIGHT; y += 30) {
    for (let x = 15; x < WIDTH; x += 30) {
      ctx.beginPath();
      ctx.arc(x, y, 1.7, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.translate(9, 10);
  ctx.fillStyle = "rgba(60, 50, 30, 0.18)";
  ctx.fill(card);
  ctx.restore();

  ctx.lineWidth = 7;
  ctx.stroke(card);
  for (const heart of HEARTS) paintHeart(ctx, ...heart);
  ctx.restore();
}

function handCutCard(): Path2D {
  const wave = (v: number) => Math.sin(v * 0.019) * 3 + Math.sin(v * 0.043 + 1) * 2;
  const right = WIDTH - MARGIN_X;
  const bottom = HEIGHT - MARGIN_Y;
  const path = new Path2D();
  for (let x = MARGIN_X; x < right; x += 8) path.lineTo(x, MARGIN_Y + wave(x));
  for (let y = MARGIN_Y; y < bottom; y += 8) path.lineTo(right + wave(y + 300), y);
  for (let x = right; x > MARGIN_X; x -= 8) path.lineTo(x, bottom + wave(x + 700));
  for (let y = bottom; y > MARGIN_Y; y -= 8) path.lineTo(MARGIN_X + wave(y + 900), y);
  path.closePath();
  return path;
}

function paintHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, turn: number) {
  const heart = new Path2D("M0 .95C-.5 .5-1.15 .1-1-.45C-.86-.98-.22-.95 0-.38C.22-.95 .86-.98 1-.45C1.15 .1 .5 .5 0 .95Z");
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.fill(heart);
  ctx.lineWidth = 5 / size;
  ctx.stroke(heart);
  ctx.restore();
}
