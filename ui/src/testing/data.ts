// A calendar and a case as the API gives them, for the tests to start from.

import type { AdminCase, CalendarData, CaseDetail, GridCase, MailSettings, Memory, Reply } from "../api/types";
import { CASE_COUNT } from "../lib/app";
import { CENTERED } from "../lib/frame";
import type { Routes } from "./server";

/** Case 1 open, case 2 ready, case 3 dated, the others not decided. */
function gridCase(n: number): GridCase {
  if (n === 1) return { n, date: "2026-12-01", state: "open", title: "Un livre" };
  if (n === 2) return { n, date: "2026-12-10", state: "ready" };
  return { n, date: n === 3 ? "2026-12-19" : "", state: "locked" };
}

export const calendarData: CalendarData = {
  settings: {
    recipient: "Léa",
    sender: "Paul",
    subtitle: "",
    note: "",
    signature: "",
    initials: "P",
    startDate: "2026-12-01",
    openTime: "08:00",
    accent: "#c0392b",
    background: "collage",
    lang: "fr",
  },
  openedCount: 1,
  next: "2026-12-19",
  cases: Array.from({ length: CASE_COUNT }, (_, i) => gridCase(i + 1)),
  memories: ["Tahiti", "Lyon", "Rome", "Oslo"].map((title) => ({
    id: title,
    url: `/api/memories/${title}`,
    thumb: `/api/memories/${title}/thumb`,
    crop: CENTERED,
    title,
    when: "",
  })),
  souvenirs: [],
};

export const openCase: CaseDetail = {
  n: 1,
  date: "2026-12-01",
  state: "open",
  title: "Un livre",
  message: "Bonne lecture.",
  kind: "",
  openedAt: "2026-12-01T09:00:00+04:00",
};

export const emptyReply: Reply = { heart: false, word: "", photos: [], at: "2026-12-01T10:00:00+04:00" };

/** Case n as the admin sees it: empty, but for what is given. */
export const adminCase = (n: number, given: Partial<AdminCase> = {}): AdminCase => ({
  n,
  date: "",
  time: "",
  state: "locked",
  title: "",
  message: "",
  kind: "",
  active: false,
  status: "todo",
  ...given,
});

/** Case 1 opened, case 2 ready, case 3 with its gift but not activated. */
export const adminCases: AdminCase[] = [
  adminCase(1, { ...openCase, active: true, status: "open" }),
  adminCase(2, { date: "2026-12-10", title: "Un dîner", state: "ready", active: true, status: "ready" }),
  adminCase(3, { date: "2026-12-19", title: "Un concert" }),
];

export const mailSettings: MailSettings = { to: "lea@example.org", from: "Ton calendrier", canSend: true };

export const memory = (id: string, given: Partial<Memory> = {}): Memory => ({
  id,
  url: `/api/admin/memories/${id}`,
  thumb: `/api/admin/memories/${id}/thumb`,
  crop: CENTERED,
  title: "",
  when: "",
  takenAt: "",
  place: "",
  source: "",
  hasThumb: true,
  ...given,
});

/** What every admin page asks for, once logged in. */
export const loggedIn: Routes = {
  "GET /api/admin/me": undefined,
  "GET /api/admin/link": { url: "https://example.org/?k=secret" },
};
