// Dates in the language shown (or the one asked: her souvenir's), read in
// Réunion's time zone like the server.

import i18n, { currentLang, type Lang, localeOf } from "../i18n";

const ZONE = "Indian/Reunion";

/** A day (YYYY-MM-DD) as the instant to format it from (in UTC). */
function utcDay(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** How days are written in lang, as options say. */
const dayFormat = (lang: Lang, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(localeOf(lang), { timeZone: "UTC", ...options });

/** "2027-01-16" → "16 janv.", with the year when asked: "16 janv. 2027". */
export function shortDate(date: string, withYear = false, lang = currentLang()): string {
  return dayFormat(lang, { day: "numeric", month: "short", year: withYear ? "numeric" : undefined }).format(utcDay(date));
}

/** "2027-01-16" → { month: "JANV", day: "16" }: a tear-off calendar's page. */
export function calendarPage(date: string, lang = currentLang()) {
  const month = dayFormat(lang, { month: "short" }).format(utcDay(date)).replace(".", "").toUpperCase();
  return { month, day: String(Number(date.slice(8))) };
}

/** "2027-01-16" → how many days from now's day in Réunion: 0 that day. */
export function daysFromToday(date: string, now: number): number {
  return utcDay(date) / 86_400_000 - dayNumber(now);
}

/** "2027-01-16" → "16 janvier 2027"; the first of a month as the language
 *  writes it ("1er mars 2027"). */
export function longDate(date: string, lang = currentLang()): string {
  return dayFormat(lang, { day: "numeric", month: "long", year: "numeric" })
    .formatToParts(utcDay(date))
    .map((p) => (p.type === "day" && p.value === "1" ? i18n.t("format.firstDay", { lng: lang }) : p.value))
    .join("");
}

/** "2027-01-16" → "samedi 16 janvier 2027", or "sam. 16 janvier 2027". */
export function fullDate(date: string, lang = currentLang(), weekday: "long" | "short" = "long"): string {
  return `${dayFormat(lang, { weekday }).format(utcDay(date))} ${longDate(date, lang)}`;
}

/** A day (YYYY-MM-DD) as a calendar's component takes it: that day where the
 *  browser is; and back. */
export function dateOf(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const isoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "2019-07-14" → "juillet 2019": how a memory's date is often written. */
export function monthYear(date: string): string {
  return dayFormat(currentLang(), { month: "long", year: "numeric" }).format(utcDay(date));
}

/** An instant → its day there, "2027-01-16". */
export function dayOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date(iso));
}

/** An instant → "16 janvier". */
export function longDay(iso: string): string {
  return new Intl.DateTimeFormat(localeOf(), { timeZone: ZONE, day: "numeric", month: "long" }).format(new Date(iso));
}

/** An instant → "16 janv., 19:04" (the browser's layout for the language). */
export function dayAndTime(iso: string): string {
  const f = new Intl.DateTimeFormat(localeOf(), {
    timeZone: ZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return f.format(new Date(iso));
}

/** "4" → "La numéro 4 est prête", [4, 5] → "Les numéros 4 et 5 sont prêtes". */
export function readyLine(ns: number[]): string {
  const list = new Intl.ListFormat(localeOf(), { type: "conjunction" }).format(ns.map(String));
  return i18n.t("format.readyLine", { count: ns.length, list });
}

const pad = (n: number) => String(n).padStart(2, "0");

/** An instant → its hour in Réunion: "9 h", "18 h 30" ("9:00", "18:30"
 *  in English). */
export function hourOf(iso: string): string {
  const f = new Intl.DateTimeFormat("fr-FR", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hourCycle: "h23" });
  const [h, m] = f.format(new Date(iso)).split(":").map(Number);
  return m ? i18n.t("format.hourMinutes", { h, m: pad(m) }) : i18n.t("format.hour", { h });
}

/** Time left, split: whole days, hours, minutes and seconds (none below 0). */
export function timeLeft(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** The calendar day of an instant in Réunion, as a day number. */
function dayNumber(ms: number): number {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date(ms)).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Time left until at, from now (ms), as a stamp on a case: "J-9" ("D-9"
 *  in English; days on the calendar, as one counts to a birthday) from 24
 *  hours on, then "H-5" (hours begun: 4 h 59 is H-5), then "12:34" in the
 *  last hour. */
export function countdownStamp(at: number, now: number): string {
  const { days, hours, minutes, seconds } = timeLeft(at - now);
  if (days) return i18n.t("format.daysLeft", { days: dayNumber(at) - dayNumber(now) });
  if (hours) return i18n.t("format.hoursLeft", { hours: Math.ceil((at - now) / 3600_000) });
  return `${pad(minutes)}:${pad(seconds)}`;
}
