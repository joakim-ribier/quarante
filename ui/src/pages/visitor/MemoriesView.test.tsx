import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calendarData } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { serve } from "../../testing/server";

const titles = calendarData.memories.map((m) => m.title);
const topTitle = () => document.querySelector(".memory.top figcaption")?.textContent ?? "";

describe("her memories", () => {
  beforeEach(() => {
    // Less motion: the polaroids leave at once.
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduced-motion"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("open over the calendar from the button, one after the other, and close", async () => {
    serve({ "GET /api/calendar": calendarData });
    const user = openApp("/");

    await user.click(await screen.findByRole("link", { name: "Nos souvenirs" }));
    const pile = within(await screen.findByRole("dialog", { name: "Nos souvenirs" }));
    const seen = new Set<string>();
    for (const i of titles.keys()) {
      expect(pile.getByText(`${i + 1} / ${titles.length}`)).toBeTruthy();
      seen.add(topTitle());
      await user.click(pile.getByRole("button", { name: /Un autre souvenir/ }));
    }
    expect([...seen].sort()).toEqual([...titles].sort());
    // Round again.
    expect(pile.getByText(`1 / ${titles.length}`)).toBeTruthy();
    expect(seen.has(topTitle())).toBe(true);

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.pathname).toBe("/");
  });

  it("have no button without a photo", async () => {
    serve({ "GET /api/calendar": { ...calendarData, memories: [] } });
    openApp("/");

    await screen.findByRole("region", { name: "Les 40 cases" });
    expect(screen.queryByRole("link", { name: "Nos souvenirs" })).toBeNull();
  });
});
