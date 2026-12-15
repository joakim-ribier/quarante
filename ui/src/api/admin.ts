// The admin's side of the API.

import type { PhotoUpload } from "../lib/image";
import { photoForm, request, upload } from "./http";
import type {
  AdminCase,
  CalendarData,
  CaseInput,
  Crop,
  LibraryPhoto,
  MailSettings,
  Memory,
  MemoryInput,
  ServerStatus,
  Settings,
} from "./types";

const cases = (n: number) => `/api/admin/cases/${n}`;

export const adminApi = {
  login: (password: string) => request<void>("POST", "/api/admin/login", { password }),
  status: () => request<ServerStatus>("GET", "/api/admin/status"),
  logout: () => request<void>("POST", "/api/admin/logout"),
  /** Resolves when the admin's session is valid. */
  me: () => request<void>("GET", "/api/admin/me"),

  settings: () => request<Settings>("GET", "/api/admin/settings"),
  /** Her calendar as she sees it now, for the preview (its photos' links are the admin's). */
  calendar: () => request<CalendarData>("GET", "/api/admin/calendar"),
  saveSettings: (s: Settings) => request<Settings>("PUT", "/api/admin/settings", s),
  link: () => request<{ url: string }>("GET", "/api/admin/link"),
  /** A new link in place of the old one, which stops working. */
  renewLink: () => request<{ url: string }>("POST", "/api/admin/link"),

  mail: () => request<MailSettings>("GET", "/api/admin/mail"),
  saveMail: (to: string) => request<MailSettings>("PUT", "/api/admin/mail", { to }),
  /** Empty puts the default name back. */
  saveMailFrom: (from: string) => request<MailSettings>("PUT", "/api/admin/mail/from", { from }),
  /** Sends to `to` the reminder of case 1, marked as a test. */
  testMail: (to: string) => request<void>("POST", "/api/admin/mail/test", { to }),
  /** Sends to `to` a souvenir of case 1 drawn here, marked as a test. */
  testSouvenir: (to: string, picture: Blob) => {
    const form = new FormData();
    form.append("to", to);
    form.append("souvenir", picture, "souvenir-1.jpg");
    return request<void>("POST", "/api/admin/mail/test/souvenir", form);
  },
  /** Mails her the reminder of a ready or open case again. */
  resendReminder: (n: number) => request<void>("POST", `${cases(n)}/mail/reminder`),
  /** Mails her the souvenir she made of a case again. */
  resendSouvenir: (n: number) => request<void>("POST", `${cases(n)}/mail/souvenir`),

  cases: () => request<AdminCase[]>("GET", "/api/admin/cases"),
  case: (n: number) => request<AdminCase>("GET", cases(n)),
  saveCase: (n: number, c: CaseInput) => request<AdminCase>("PUT", cases(n), c),
  /** Empties the case, its photo file too. */
  resetCase: (n: number) => request<AdminCase>("DELETE", cases(n)),
  /** Exchanges what the two cases hold, each keeping its date; answers them all. */
  swapGifts: (n: number, other: number) => request<AdminCase[]>("POST", `${cases(n)}/swap`, { with: other }),
  /** Empties case n for a new gift, its gift and the next ones moving one case on; answers them all. */
  insertCase: (n: number) => request<AdminCase[]>("POST", `${cases(n)}/insert`),
  /** Takes out the empty case n, the next ones moving one case back; answers them all. */
  removeCase: (n: number) => request<AdminCase[]>("POST", `${cases(n)}/remove`),
  activate: (n: number) => request<AdminCase>("POST", `${cases(n)}/activate`),
  deactivate: (n: number) => request<AdminCase>("POST", `${cases(n)}/deactivate`),
  forgetOpening: (n: number) => request<AdminCase>("DELETE", `${cases(n)}/opened`),
  uploadPhoto: (n: number, photo: PhotoUpload, onProgress: (sent: number) => void) =>
    upload<AdminCase>(`${cases(n)}/photo`, photoForm(photo, `case-${n}.jpg`), onProgress),
  setPhotoCrop: (n: number, crop: Crop) => request<AdminCase>("PUT", `${cases(n)}/photo/crop`, { crop }),
  deletePhoto: (n: number) => request<AdminCase>("DELETE", `${cases(n)}/photo`),

  /** Every photo shown, and whether its original is kept. */
  library: () => request<LibraryPhoto[]>("GET", "/api/admin/library"),
  attachOriginal: (id: string, original: File, onProgress: (sent: number) => void) => {
    const form = new FormData();
    form.append("original", original, original.name);
    return upload<void>(`/api/admin/library/${encodeURIComponent(id)}/original`, form, onProgress);
  },

  /** Where the zip of the originals is downloaded (handler/originals.go). */
  originalsZip: "/api/admin/originals.zip",

  memories: () => request<Memory[]>("GET", "/api/admin/memories"),
  /** meta: what the original said (the server names the town). */
  addMemory: (photo: PhotoUpload, onProgress: (sent: number) => void) =>
    upload<Memory[]>("/api/admin/memories", photoForm(photo, "memory.jpg"), onProgress),
  updateMemory: (id: string, input: MemoryInput) => request<Memory[]>("PUT", `/api/admin/memories/${encodeURIComponent(id)}`, input),
  clearMemories: () => request<Memory[]>("DELETE", "/api/admin/memories"),
  deleteMemory: (id: string) => request<Memory[]>("DELETE", `/api/admin/memories/${encodeURIComponent(id)}`),
};
