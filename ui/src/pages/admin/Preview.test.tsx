import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adminCase, adminCases, calendarData, loggedIn } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, serve } from "../../testing/server";

const pages = {
  ...loggedIn,
  "GET /api/admin/settings": calendarData.settings,
  "GET /api/admin/calendar": calendarData,
  "GET /api/admin/cases/3": adminCases[2],
  "GET /api/admin/cases/4": adminCase(4),
};
const seal = () => screen.findByRole("button", { name: "Briser le cachet et ouvrir" });

describe("the preview of a case", () => {
  it("plays its opening, without opening it for her", async () => {
    const calls = serve(pages);
    const user = openApp("/admin/cases/3/apercu");

    await user.click(await seal());
    expect(await screen.findByRole("heading", { name: "Un concert" })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Envoyer un cœur" }).disabled).toBe(true);
    expect(changes(calls)).toEqual([]);
  });

  it("plays again", async () => {
    serve(pages);
    const user = openApp("/admin/cases/3/apercu");

    await user.click(await seal());
    await screen.findByRole("heading", { name: "Un concert" });
    await user.click(screen.getByRole("button", { name: "Rejouer" }));
    expect(await seal()).toBeTruthy();
  });

  it("warns that the gift has no title yet", async () => {
    serve(pages);
    const user = openApp("/admin/cases/4/apercu");

    await user.click(await seal());
    expect(await screen.findByText("Cette case n'a pas encore de titre.")).toBeTruthy();
  });
});
