// "Mon souvenir": an opened case as a page to keep, with up to three
// memories of the collage beside the gift (picked in CaptureComposer).
// Drawn on a canvas from the page's own photos, colours and fonts, in the
// look of her pages (capturePage), mounted as a print (captureMount);
// 1080 × 1350, a phone's portrait.

import type { CaseDetail, Draft, FramedPhoto, People, Recipe } from "../api/types";
import { EMOJI_AN } from "./emoji";
import type { Theme } from "./theme";
import { APP_NAME } from "./app";
import { type Box, type CaptureInput, HEIGHT, pageColors, PIXELS, tryLoad, WIDTH } from "./captureKit";
import { drawMount } from "./captureMount";
import { drawCapturePage } from "./capturePage";
import { dayOf } from "./format";
import { memoryCaption } from "./look";
import { visitOrder, visitRanks } from "./shuffle";
import { newestFirst } from "./newest";

export type { Box, CaptureInput } from "./captureKit";

/** How many memories the picture holds beside the gift. */
const BESIDE_SLOTS = 3;

/** The memories a capture starts with: the first of this visit's shuffle,
 *  the ones touching the page on screen. */
function defaultBeside(memories: FramedPhoto[]): FramedPhoto[] {
  return visitOrder(memories, (p) => p.url, visitRanks).slice(0, BESIDE_SLOTS);
}

/** Her photos of the moment, as photos of the strip, framed as she did,
 *  untitled: she writes their caption on the picture herself. They have
 *  no thumbnail of their own: the photo stands for it. */
export function momentsOf(detail: CaseDetail): FramedPhoto[] {
  return (detail.reply?.photos ?? []).map((p) => ({ id: p.id, url: p.url, thumb: p.url, crop: p.crop, title: "", when: "" }));
}

/** The photos she may lay by the gift: hers of the moment first, then the
 *  collage's, the most recently taken first, those of no known day last.
 *  One of hers also in the collage (the same file) shows once, as hers. */
export function stripOf(detail: CaseDetail, memories: FramedPhoto[]): FramedPhoto[] {
  const moments = momentsOf(detail);
  return [...moments, ...newestFirst(memories.filter((m) => !moments.some((p) => p.id === m.id)))];
}

/** The photos a capture starts with beside the gift, slot by slot: her
 *  moments first, then the collage's taken on the gift's day (the case's
 *  without), then others. */
export function startingBeside(detail: CaseDetail, memories: FramedPhoto[], day = ""): (FramedPhoto | null)[] {
  const moments = momentsOf(detail);
  const collage = stripOf(detail, memories).slice(moments.length);
  const isOfDay = (p: FramedPhoto) => p.takenAt === (day || giftDayOf(detail));
  const start = [...moments, ...collage.filter(isOfDay), ...defaultBeside(collage.filter((p) => !isOfDay(p)))];
  return Array.from({ length: BESIDE_SLOTS }, (_, i) => start[i] ?? null);
}

/** Her slots from her draft: each photo found again, with her caption; one
 *  gone since leaves its place empty. */
export function besideOfDraft(draft: Draft, photos: FramedPhoto[]): (FramedPhoto | null)[] {
  return Array.from({ length: BESIDE_SLOTS }, (_, i) => {
    const kept = draft.beside[i];
    const photo = kept && photos.find((p) => p.id === kept.photo);
    return photo ? { ...photo, title: kept.caption, when: "" } : null;
  });
}

/** The day her souvenir gives the gift unless she picks another: the
 *  admin's, when known, or the case's. */
export const giftDayOf = (detail: CaseDetail) => detail.giftDay || detail.date;

/** Her souvenir as it stands, to take it up later: the day "" while the
 *  one given (giftDayOf), the texts as the server keeps them. */
export function draftOf(detail: CaseDetail, beside: (FramedPhoto | null)[], { day = "", giftCaption = "" }: PictureText): Draft {
  return {
    day: day === giftDayOf(detail) ? "" : day,
    giftCaption: giftCaption.trim(),
    beside: beside.map((p) => p && { photo: p.id, caption: memoryCaption(p).trim() }),
  };
}

/** What she writes on the picture itself, nowhere else: the day the gift
 *  took place (giftDayOf without; a box often opens before its gift) and
 *  the gift's caption. */
export interface PictureText {
  day?: string;
  giftCaption?: string;
}

/** The capture of an opened case, signed by its sender and dated today,
 *  with memories beside and her word under it, in her language. */
export function captureInputOf(
  detail: CaseDetail,
  people: People,
  beside: (FramedPhoto | null)[],
  word: string,
  { day = "", giftCaption = "" }: PictureText = {},
): CaptureInput {
  const { n, title, message, photo, photoCrop, openedAt } = detail;
  const date = day || giftDayOf(detail);
  const { sender, recipient, startDate: birthday, lang } = people;
  const madeOn = dayOf(new Date().toISOString());
  return {
    n,
    date,
    title,
    message,
    sender,
    recipient,
    birthday,
    photo,
    photoCrop,
    openedAt,
    giftCaption: giftCaption.trim(),
    beside,
    word: word.trim(),
    madeOn,
    lang,
  };
}

/** What a picture is drawn from, beyond its case: kept with it, to draw it
 *  again some day. Her word as written on it ("" if kept off). */
export function recipeOf(input: CaptureInput, theme: Theme): Recipe {
  const beside = input.beside.map((p) => p && { photo: p.id, crop: p.crop, caption: memoryCaption(p) });
  return { day: input.date, giftCaption: input.giftCaption, word: input.word, theme, beside };
}

/** The picture drawn, and where its memory slots are on it. */
export interface DrawnCase {
  canvas: HTMLCanvasElement;
  slots: Box[];
}

/** A drawn page as the JPEG to keep. */
export function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("export"))), "image/jpeg", 0.92));
}

/** A blank canvas of the picture's pixels, drawn on at its size. */
function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * PIXELS;
  canvas.height = HEIGHT * PIXELS;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.scale(PIXELS, PIXELS);
  return [canvas, ctx];
}

/** Draws the page of an opened case in this style, mounted as a print
 *  (captureMount). */
export async function drawCase(input: CaptureInput, theme: Theme): Promise<DrawnCase> {
  const [page, pageCtx] = newCanvas();
  const [canvas, ctx] = newCanvas();

  // The app's own emoji is a file of its own, loaded only if asked for.
  const letters = `a${EMOJI_AN}`;
  await Promise.all([
    document.fonts.load('700 40px "Caveat"', letters),
    document.fonts.load('500 40px "Caveat"', letters),
    document.fonts.load('400 20px "Special Elite"'),
  ]);
  const slots = Array.from({ length: BESIDE_SLOTS }, (_, i) => input.beside[i] ?? null);
  const [gift, ...images] = await Promise.all([tryLoad(input.photo), ...slots.map((m) => tryLoad(m?.url))]);
  const beside = slots.map((memory, i) => (memory && images[i] ? { memory, img: images[i] } : null));

  const colors = pageColors(theme);
  const boxes = drawCapturePage(pageCtx, colors, input, { gift, beside });
  return { canvas, slots: drawMount(ctx, colors, page, input, boxes) };
}

/** On a phone, opens its share sheet (Photos, messages…); on a computer,
 *  or where files cannot be shared, downloads the picture. */
export async function shareCapture(blob: Blob, n: number): Promise<void> {
  const file = new File([blob], `40-quarante-case-${n}.jpg`, { type: "image/jpeg" });
  const isPhone = window.matchMedia("(pointer: coarse)").matches;
  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: APP_NAME });
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw e; // closing the sheet is fine
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
