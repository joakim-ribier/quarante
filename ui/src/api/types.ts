// The shapes the Go API answers with (server/internal/handler/dto.go).

import type { Lang } from "../i18n";

/** What the visitor sees of a case. */
export type State = "locked" | "ready" | "open";

/** Where a case stands, as the admin sees it. */
export type Status = "todo" | "waiting" | "late" | "ready" | "open";

/** The calendar's background: dotted paper, or a collage of memories. */
export type Background = "paper" | "collage";

export interface Settings {
  recipient: string;
  sender: string;
  subtitle: string;
  /** The hand-written line on the calendar; may be empty. */
  note: string;
  signature: string;
  /** Pressed into the wax seals; never empty. */
  initials: string;
  /** YYYY-MM-DD: the birthday, on top of the calendar. */
  startDate: string;
  /** HH:MM: the hour cases open on their day, unless one sets its own. */
  openTime: string;
  /** #rrggbb */
  accent: string;
  background: Background;
  /** The language her mails and her souvenirs are in; her calendar follows her browser. */
  lang: Lang;
}

/** A case in the visitor's grid: title and photo come with an open case only. */
/** Who gives the gifts, to whom, from which birthday. */
export type People = Pick<Settings, "sender" | "recipient" | "startDate" | "lang">;

export interface GridCase {
  n: number;
  /** YYYY-MM-DD, or empty while not decided ("bientôt"). */
  date: string;
  state: State;
  /** When an activated locked case opens (ISO): its countdown. */
  opensAt?: string;
  title?: string;
  photo?: string;
  /** How photo is framed in its polaroid; comes with photo. */
  photoCrop?: Crop;
}

export interface CalendarData {
  settings: Settings;
  openedCount: number;
  /** The nearest date of a locked case, if any is set. */
  next?: string;
  /** When the case of next opens (ISO), if it is activated. */
  nextAt?: string;
  cases: GridCase[];
  /** The collage's photos; empty on the paper background. */
  memories: FramedPhoto[];
  /** The pictures "Mon souvenir" she made, by case number. */
  souvenirs: KeptSouvenir[];
}

/** The souvenir of case n, in her pile of them. */
export interface KeptSouvenir extends Souvenir {
  n: number;
  /** Its thumbnail, for the pile. */
  thumb: string;
}

/** How a whole photo is framed in its polaroid. At zoom 1 the photo,
 *  turned by rotation, just covers the frame, centred; x and y then move
 *  it, in percent of the frame's width and height. */
export interface Crop {
  x: number;
  y: number;
  /** 1 to 5 */
  zoom: number;
  /** 0, 90, 180 or 270 */
  rotation: number;
}

/** A whole photo, its framing, and the words on its polaroid. */
export interface FramedPhoto {
  /** Names it in a souvenir's recipe. */
  id: string;
  url: string;
  /** Its thumbnail: a few dozen kB, for the collage and the piles. */
  thumb: string;
  crop: Crop;
  /** Both may be empty; when is free text ("été 2019"). */
  title: string;
  when: string;
  /** The day it was taken (YYYY-MM-DD), from its metadata; or "". None for
   *  her photos of the moment. */
  takenAt?: string;
}

/** What she drew her souvenir from, kept beside it to draw it again some
 *  day (server: store.Recipe). */
export interface Recipe {
  /** The day the gift took place (YYYY-MM-DD). */
  day: string;
  giftCaption: string;
  /** Her word as written on it; "" if none was. */
  word: string;
  theme: "notebook" | "dark";
  /** Slot by slot; null leaves one empty. */
  beside: ({ photo: string; crop: Crop; caption: string } | null)[];
}

/** What this installation has. */
export interface ServerStatus {
  /** How many towns the server knows, to name where photos were taken; 0
   *  without their list. */
  towns: number;
}

/** A photo of the collage, for the admin. */
export interface Memory extends FramedPhoto {
  takenAt: string;
  /** The town nearest to where it was taken, from its metadata; or "". */
  place: string;
  /** The SHA-256 of the file as picked (lib/upload), or "" for older ones. */
  source: string;
  /** Its thumbnail is made; else the server could not make it. */
  hasThumb: boolean;
}

/** What the admin sets on a photo of the collage. */
export type MemoryInput = Pick<FramedPhoto, "crop" | "title" | "when">;

/** A ready or open case, whole. */
export interface CaseDetail {
  n: number;
  /** YYYY-MM-DD, or empty while not decided. */
  date: string;
  state: State;
  title: string;
  message: string;
  kind: string;
  /** YYYY-MM-DD, the day the gift takes place, when the admin knows it;
   *  empty or none: the case's date. */
  giftDay?: string;
  photo?: string;
  /** How photo is framed in its polaroid; comes with photo. */
  photoCrop?: Crop;
  openedAt?: string;
  /** What she sent back; none until she does. */
  reply?: Reply;
}

/** What the visitor sends back about an open case. */
export interface Reply {
  heart: boolean;
  word: string;
  /** Her photos of the moment, in the order sent, shown centred. */
  photos: ReplyPhoto[];
  /** The picture "Mon souvenir" made of the case, once for all. */
  souvenir?: Souvenir;
  /** Her souvenir not made yet, as she left it; none once made. */
  draft?: Draft;
  /** When she last changed it (ISO). */
  at: string;
}

/** The souvenir she made of a case, and when (ISO). */
export interface Souvenir {
  url: string;
  at: string;
}

/** One of her photos of the moment, as she framed it: id to frame or
 *  remove it. */
export interface ReplyPhoto {
  id: string;
  url: string;
  crop: Crop;
}

/** What the visitor writes back. */
/** Her reply; a draft left out keeps the one there. */
export type ReplyInput = Pick<Reply, "heart" | "word" | "draft">;

/** Her souvenir not made yet: what she wrote on it, its photos by id. */
export interface Draft {
  /** The day of the gift she gave (YYYY-MM-DD); "" for the case's. */
  day: string;
  giftCaption: string;
  /** Slot by slot; null for an empty one. A photo gone since is left out. */
  beside: ({ photo: string; caption: string } | null)[];
}

export interface AdminCase extends CaseDetail {
  /** HH:MM, its own hour; empty: the settings' openTime. */
  time: string;
  /** When it opens (ISO), at whichever hour; none without a date. */
  opensAt?: string;
  active: boolean;
  activatedAt?: string;
  /** When its reminder mail was sent. */
  notifiedAt?: string;
  status: Status;
}

/** What the admin writes in a case. */
export type CaseInput = Pick<AdminCase, "date" | "time" | "title" | "message" | "kind"> & { giftDay: string };

/** Where the reminder mails go, and whether the server can send any. */
export interface MailSettings {
  /** Empty: no reminder. */
  to: string;
  /** The sender's name her mails show. */
  from: string;
  canSend: boolean;
}

/** Where a photo of the album shows: one of her photos of the moment
 *  (reply, with its case), or a photo of the collage (memory). */
export interface PhotoUse {
  kind: "reply" | "memory";
  n?: number;
}

/** A photo shown, and whether its original is kept. */
export interface LibraryPhoto {
  id: string;
  url: string;
  uses: PhotoUse[];
  /** The original's SHA-256, known without it for the collage's photos. */
  source?: string;
  hasOriginal: boolean;
}
