import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calendarData } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { serve } from "../../testing/server";

const souvenirs = [1, 2].map((n) => ({
  n,
  url: `/api/souvenirs/${n}?v=${n}`,
  thumb: `/api/souvenirs/${n}/thumb?v=${n}`,
  at: "2026-12-02T10:00:00+04:00",
}));
const topPicture = () => document.querySelector<HTMLImageElement>(".memory.top img")?.alt ?? "";

describe("her souvenirs", () => {
  beforeEach(() => {
    // Less motion: the pictures leave at once.
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduced-motion"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("open over the calendar from the button above the memories', one after the other, and close", async () => {
    serve({ "GET /api/calendar": { ...calendarData, souvenirs } });
    const user = openApp("/");

    const button = await screen.findByRole("link", { name: "Mes souvenirs" });
    expect(button.nextElementSibling?.getAttribute("aria-label")).toBe("Nos souvenirs");
    await user.click(button);
    const pile = within(await screen.findByRole("dialog", { name: "Mes souvenirs" }));
    const seen = new Set<string>();
    for (const i of souvenirs.keys()) {
      expect(pile.getByText(`${i + 1} / ${souvenirs.length}`)).toBeTruthy();
      seen.add(topPicture());
      await user.click(pile.getByRole("button", { name: /Un autre souvenir/ }));
    }
    expect([...seen].sort()).toEqual(["Mon souvenir de la case 1", "Mon souvenir de la case 2"]);

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.pathname).toBe("/");
  });

  it("have their button greyed until she has made one", async () => {
    serve({ "GET /api/calendar": { ...calendarData, memories: [] } });
    openApp("/");

    const button = await screen.findByRole<HTMLButtonElement>("button", { name: /^Mes souvenirs : aucun/ });
    expect(button.disabled).toBe(true);
    expect(screen.queryByRole("link", { name: "Mes souvenirs" })).toBeNull();
  });

  it("lead back to the calendar when there are none", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/souvenirs");

    await screen.findByRole("region", { name: "Les 40 cases" });
    await waitFor(() => expect(window.location.pathname).toBe("/"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
