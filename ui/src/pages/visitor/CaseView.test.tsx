import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { calendarData, emptyReply, openCase } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, refusal, serve } from "../../testing/server";

const gift = () => screen.findByRole("heading", { name: "Un livre" });

// The address changes before React takes the case away: both are waited for.
const backOnCalendar = () =>
  waitFor(() => {
    expect(window.location.pathname).toBe("/");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

describe("a ready case", () => {
  it("opens only once she breaks the seal", async () => {
    const opened = { ...openCase, n: 2 };
    const calls = serve({ "GET /api/calendar": calendarData, "POST /api/cases/2/open": opened });
    const user = openApp("/case/2");

    const seal = await screen.findByRole("button", { name: "Briser le cachet et ouvrir" });
    expect(changes(calls)).toEqual([]);

    await user.click(seal);
    expect(await gift()).toBeTruthy();
    expect(changes(calls).map((c) => c.route)).toEqual(["POST /api/cases/2/open"]);
  });
});

describe("an open case", () => {
  const pages = { "GET /api/calendar": calendarData, "POST /api/cases/1/open": openCase };

  it("shows the gift and its message, then goes back to the calendar", async () => {
    serve(pages);
    const user = openApp("/case/1");

    await gift();
    expect(screen.getByRole("region", { name: "Le mot de Paul" }).textContent).toContain("Bonne lecture.");
    expect(screen.queryByText(/Ouverture signalée/)).toBeNull();

    await user.keyboard("{Escape}");
    await backOnCalendar();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Case 1, ouverte : Un livre");
  });

  it("sends her heart, her word kept", async () => {
    const reply = { ...emptyReply, word: "Merci !" };
    const calls = serve({
      ...pages,
      "POST /api/cases/1/open": { ...openCase, reply },
      "PUT /api/cases/1/reply": { ...openCase, reply: { ...reply, heart: true } },
    });
    const user = openApp("/case/1");

    await user.click(await screen.findByRole("button", { name: "Envoyer un cœur" }));
    expect(await screen.findByRole("button", { name: "Retirer ton cœur" })).toBeTruthy();
    expect(changes(calls).at(-1)?.body).toEqual({ heart: true, word: "Merci !" });
  });

  it("says so when her heart did not go", async () => {
    serve({ ...pages, "PUT /api/cases/1/reply": () => refusal(500, "server_error") });
    const user = openApp("/case/1");

    await user.click(await screen.findByRole("button", { name: "Envoyer un cœur" }));
    expect(await screen.findByText("Erreur du serveur.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Envoyer un cœur" })).toBeTruthy();
  });
});

describe("a locked case", () => {
  it("leads back to the calendar", async () => {
    serve({ "GET /api/calendar": calendarData, "POST /api/cases/3/open": () => refusal(404, "not_found") });
    openApp("/case/3");

    await backOnCalendar();
  });
});
