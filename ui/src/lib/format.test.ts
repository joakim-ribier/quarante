import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setLang } from "../i18n";
import { countdownStamp, dayAndTime, fullDate, hourOf, longDate, longDay, monthYear, readyLine, shortDate } from "./format";

describe("shortDate", () => {
  it.each([
    ["2027-01-16", false, "16 janv."],
    ["2027-01-16", true, "16 janv. 2027"],
    ["2026-12-01", false, "1 déc."],
  ])("%s (year: %s) → %s", (date, withYear, expected) => {
    expect(shortDate(date, withYear)).toBe(expected);
  });
});

describe("longDate", () => {
  it.each([
    ["2027-01-16", "16 janvier 2027"],
    ["2027-03-01", "1er mars 2027"],
  ])("%s → %s", (date, expected) => {
    expect(longDate(date)).toBe(expected);
  });
});

describe("fullDate", () => {
  it.each([
    ["2026-12-06", "dimanche 6 décembre 2026"],
    ["2027-03-01", "lundi 1er mars 2027"],
  ])("%s → %s", (date, expected) => {
    expect(fullDate(date)).toBe(expected);
  });
});

describe("instants, read in Réunion's time", () => {
  // 21:30 UTC on 15 Jan is already 16 Jan, 01:30 in Réunion (UTC+4).
  const lateUTC = "2027-01-15T21:30:00Z";

  it("longDay uses Réunion's day", () => {
    expect(longDay(lateUTC)).toBe("16 janvier");
  });

  it("dayAndTime uses Réunion's day and hour", () => {
    expect(dayAndTime(lateUTC)).toMatch(/^16 janv\..*01:30$/);
  });
});

describe("readyLine", () => {
  it.each([
    [[4], "La numéro 4 est prête, ouvre-la."],
    [[4, 5], "Les numéros 4 et 5 sont prêtes, ouvre-les."],
    [[3, 4, 5], "Les numéros 3, 4 et 5 sont prêtes, ouvre-les."],
  ])("%j → %s", (ns, expected) => {
    expect(readyLine(ns)).toBe(expected);
  });
});

describe("monthYear", () => {
  it("writes the month and the year", () => {
    expect(monthYear("2019-07-14")).toBe("juillet 2019");
  });
});

describe("hourOf", () => {
  it.each([
    ["2027-01-16T05:00:00Z", "9 h"],
    ["2027-01-16T14:30:00Z", "18 h 30"],
    ["2027-01-15T20:00:00Z", "0 h"],
  ])("%s → %s", (iso, expected) => {
    expect(hourOf(iso)).toBe(expected);
  });
});

describe("countdowns", () => {
  // 7 Dec 2026, 17:00 in Réunion.
  const BASE = Date.parse("2026-12-07T13:00:00Z");
  const S = 1000;
  const M = 60 * S;
  const H = 60 * M;
  const D = 24 * H;
  it.each([
    [9 * D + 6 * H, "J-9"],
    // 16 Dec, 09:00: 8 days 16 hours, but the 16th is 9 days away.
    [8 * D + 16 * H, "J-9"],
    [D, "J-1"],
    [6 * H + 12 * M + 30 * S, "H-7"],
    [23 * H + 59 * M, "H-24"],
    [H, "H-1"],
    [12 * M + 34 * S, "12:34"],
    [5 * S, "00:05"],
    [-5 * S, "00:00"],
  ])("%i ms → %s", (ms, stamp) => {
    expect(countdownStamp(BASE + ms, BASE)).toBe(stamp);
  });
});

describe("in English", () => {
  beforeAll(() => setLang("en"));
  afterAll(() => setLang("fr"));

  it.each<[string, () => string, string]>([
    ["shortDate", () => shortDate("2027-01-16", true), "16 Jan 2027"],
    ["longDate", () => longDate("2027-03-01"), "1 March 2027"],
    ["fullDate", () => fullDate("2026-12-06"), "Sunday 6 December 2026"],
    ["monthYear", () => monthYear("2019-07-14"), "July 2019"],
    ["hourOf", () => hourOf("2027-01-16T14:30:00Z"), "18:30"],
    ["hourOf on the hour", () => hourOf("2027-01-16T05:00:00Z"), "9:00"],
    ["readyLine, one", () => readyLine([4]), "Box 4 is ready, open it."],
    ["readyLine, several", () => readyLine([3, 4, 5]), "Boxes 3, 4 and 5 are ready, open them."],
    ["countdownStamp", () => countdownStamp(Date.parse("2026-12-16T05:00:00Z"), Date.parse("2026-12-07T13:00:00Z")), "D-9"],
  ])("%s → %s", (_, write, expected) => {
    expect(write()).toBe(expected);
  });

  it("writes a day in the language asked, whatever is shown", () => {
    expect(fullDate("2027-03-01", "fr")).toBe("lundi 1er mars 2027");
  });
});
