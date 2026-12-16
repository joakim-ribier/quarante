// The visitor's side of the API.

import type { PhotoUpload } from "../lib/image";
import { download, photoForm, request, upload } from "./http";
import type { CalendarData, CaseDetail, Crop, Recipe, ReplyInput } from "./types";

const cases = (n: number) => `/api/cases/${n}`;

export const visitorApi = {
  /** Trades the link's token for a session cookie. */
  login: (token: string) => request<void>("POST", "/api/visitor/login", { token }),
  calendar: () => request<CalendarData>("GET", "/api/calendar"),
  /** Opens a ready case (the first time is recorded) or reopens an open one. */
  open: (n: number) => request<CaseDetail>("POST", `${cases(n)}/open`),
  /** Her heart and word back, on an open case. */
  reply: (n: number, reply: ReplyInput) => request<CaseDetail>("PUT", `${cases(n)}/reply`, reply),
  /** One more photo of the moment, MAX_REPLY_PHOTOS at most. */
  addReplyPhoto: (n: number, photo: PhotoUpload, onProgress: (sent: number) => void) =>
    upload<CaseDetail>(`${cases(n)}/reply/photos`, photoForm(photo, `moment-${n}.jpg`), onProgress),
  setReplyPhotoCrop: (n: number, id: string, crop: Crop) =>
    request<CaseDetail>("PUT", `${cases(n)}/reply/photos/${encodeURIComponent(id)}/crop`, { crop }),
  deleteReplyPhoto: (n: number, id: string) => request<CaseDetail>("DELETE", `${cases(n)}/reply/photos/${encodeURIComponent(id)}`),
  /** Keeps the picture she made of the case, once for all, and what she
   *  drew it from; mails it to her. */
  makeSouvenir: (n: number, picture: Blob, recipe: Recipe) => {
    const form = new FormData();
    form.append("souvenir", picture, `souvenir-${n}.jpg`);
    form.append("recipe", JSON.stringify(recipe));
    return request<CaseDetail>("POST", `${cases(n)}/souvenir`, form);
  },
  /** The picture she kept, at its url (Souvenir). */
  souvenirPicture: (url: string) => download(url),
};
