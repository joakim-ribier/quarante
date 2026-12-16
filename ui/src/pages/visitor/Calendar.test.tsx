import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { calendarData } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { refusal, serve } from "../../testing/server";

const grid = () => screen.findByRole("region", { name: "Les 40 cases" });

describe("her calendar", () => {
  it("opens with her secret link, then hides it from the address", async () => {
    const calls = serve({ "POST /api/visitor/login": undefined, "GET /api/calendar": calendarData });
    openApp("/?k=secret");

    await grid();
    expect(calls[0]).toEqual({ route: "POST /api/visitor/login", body: { token: "secret" } });
    expect(window.location.search).toBe("");
  });

  it("says who it is for and since when", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");

    expect(await screen.findByText("Pour Léa")).toBeTruthy();
    expect(screen.getByText("1 déc. 2026")).toBeTruthy();
  });

  it("shows the place of each text not written yet, named as in the admin", async () => {
    const blank = { ...calendarData.settings, recipient: "", subtitle: "", note: "", signature: "", startDate: "1970-01-01" };
    serve({ "GET /api/calendar": { ...calendarData, settings: blank } });
    openApp("/");

    expect(await screen.findByText("Pour [QUI]")).toBeTruthy();
    expect(screen.getByText("1 janv. 1970")).toBeTruthy();
    for (const place of ["[SOUS-TITRE]", "[LE MOT MANUSCRIT]", "[SIGNATURE]"]) expect(screen.getByText(place)).toBeTruthy();
  });

  it("shows the texts once written", async () => {
    const written = { ...calendarData.settings, subtitle: "Une année de surprises", note: "Rien que pour toi", signature: "Paul" };
    serve({ "GET /api/calendar": { ...calendarData, settings: written } });
    openApp("/");

    for (const text of ["Une année de surprises", "Rien que pour toi", "Paul"]) expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryByText(/^\[/)).toBeNull();
  });

  it("says so when the link is wrong", async () => {
    serve({ "POST /api/visitor/login": () => refusal(401, "link_invalid") });
    openApp("/?k=wrong");

    expect(await screen.findByText("Ce lien ne marche pas")).toBeTruthy();
  });

  it("lets her open the open and ready cases only", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");

    const cases = within(await grid());
    expect(cases.getAllByRole("link").map((a) => [a.getAttribute("aria-label"), a.getAttribute("href")])).toEqual([
      ["Case 1, ouverte : Un livre", "/case/1"],
      ["Case 2, prête à ouvrir", "/case/2"],
    ]);
    expect(cases.getByRole("img", { name: "Case 3, verrouillée jusqu'au 19 déc." })).toBeTruthy();
    expect(cases.getByRole("img", { name: "Case 40, bientôt" })).toBeTruthy();
  });

  it("has a doodle in the locked cases only", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");

    const cases = within(await grid());
    for (const locked of cases.getAllByRole("img")) expect(locked.querySelector(".case-doodle")).toBeTruthy();
    for (const link of cases.getAllByRole("link")) expect(link.querySelector(".case-doodle")).toBeNull();
  });

  it("crosses off the opened cases", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");

    const boxes = await screen.findByRole("img", { name: "1 case ouverte sur 40" });
    expect(boxes.querySelectorAll(".cross")).toHaveLength(1);
  });

  it("fills the cases she made her souvenir of", async () => {
    const kept = { n: 1, url: "/s/1.jpg", thumb: "/s/1-thumb.jpg", at: "2026-12-02T10:00:00+04:00" };
    serve({ "GET /api/calendar": { ...calendarData, souvenirs: [kept] } });
    openApp("/");

    const boxes = await screen.findByRole("img", { name: "1 case ouverte sur 40, dont 1 en souvenir" });
    expect(boxes.querySelectorAll(".box.kept")).toHaveLength(1);
    expect(boxes.querySelectorAll(".cross")).toHaveLength(1);
  });

  it("tears off the ready case's day to open it", async () => {
    serve({ "GET /api/calendar": calendarData });
    const user = openApp("/");

    const day = await screen.findByRole("button", { name: "Ouvrir la case 2" });
    expect(day.textContent).toContain("10");
    expect(day.textContent).toContain("à ouvrir !");
    await user.click(day);
    expect(window.location.pathname).toBe("/case/2");
  });

  it("only swings the next case's day before its time", async () => {
    const locked = calendarData.cases.map((c) => (c.state === "ready" ? { ...c, state: "locked" as const } : c));
    serve({ "GET /api/calendar": { ...calendarData, cases: locked } });
    const user = openApp("/");

    const day = await screen.findByRole("button", { name: "Prochaine case le 19 décembre 2026" });
    expect(day.textContent).toContain("DÉC19");
    await user.click(day);
    expect(day.classList).toContain("nudged");
    expect(window.location.pathname).toBe("/");
  });

  it("can be tried again when the server is down", async () => {
    let isDown = true;
    serve({ "GET /api/calendar": () => (isDown ? refusal(500, "server_error") : calendarData) });
    const user = openApp("/");

    const retry = await screen.findByRole("button", { name: "Réessayer" });
    isDown = false;
    await user.click(retry);
    expect(await grid()).toBeTruthy();
  });
});
