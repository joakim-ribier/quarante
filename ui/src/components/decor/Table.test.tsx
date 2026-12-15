// Her piles thrown on the table, from her calendar. jsdom lays nothing out
// nor loads an image: the hand's moves are told, the photos' loading faked,
// and she asks for less motion (setupTests), so the photos are simply there.

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { calendarData } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { serve } from "../../testing/server";

vi.mock("../../lib/image", async (original) => ({
  ...(await original<typeof import("../../lib/image")>()),
  loadImage: async () => ({ naturalWidth: 400, naturalHeight: 300 }),
}));

const souvenirs = [1, 2].map((n) => ({
  n,
  url: `/api/souvenirs/${n}?v=${n}`,
  thumb: `/api/souvenirs/${n}/thumb?v=${n}`,
  at: "2026-12-02T10:00:00+04:00",
}));
const mouse = { pointerId: 1, pointerType: "mouse", button: 0 };

/** Takes the pile's button, moves it by (dx, dy), lets it go. */
const throwPile = (button: HTMLElement, dx: number, dy: number, pointerType = "mouse") => {
  const hand = { ...mouse, pointerType };
  fireEvent.pointerDown(button, { ...hand, clientX: 30, clientY: 700 });
  fireEvent.pointerMove(button, { ...hand, clientX: 30 + dx / 2, clientY: 700 + dy / 2 });
  fireEvent.pointerMove(button, { ...hand, clientX: 30 + dx, clientY: 700 + dy });
  fireEvent.pointerUp(button, { ...hand, clientX: 30 + dx, clientY: 700 + dy });
  // A finger scrolls the page instead: no click follows.
  if (pointerType === "mouse") fireEvent.click(button);
};
const sources = (root: ParentNode) => [...root.querySelectorAll("img")].map((img) => img.getAttribute("src")).sort();

describe("her piles thrown on the table", () => {
  it("spread her memories' thumbnails over the calendar, which stays", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");
    throwPile(await screen.findByRole("link", { name: "Nos souvenirs" }), 400, -300);

    const table = await screen.findByRole("dialog", { name: "Nos souvenirs" });
    await waitFor(() => expect(sources(table)).toEqual(calendarData.memories.map((m) => m.thumb).sort()));
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("region", { name: "Les 40 cases" })).toBeTruthy();
  });

  it("show one big and whole at a click, put down at another", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");
    throwPile(await screen.findByRole("link", { name: "Nos souvenirs" }), 400, -300);
    const photo = (await screen.findByRole("dialog")).querySelector(".table-photo")!;

    fireEvent.pointerDown(photo, { ...mouse, clientX: 500, clientY: 300 });
    fireEvent.pointerUp(photo, { ...mouse, clientX: 501, clientY: 300 });
    const big = screen.getByRole("button", { name: "Reposer la photo" });
    await waitFor(() => expect(calendarData.memories.map((m) => m.url)).toContain(big.querySelector("img")?.getAttribute("src")));

    fireEvent.click(big);
    expect(screen.queryByRole("button", { name: "Reposer la photo" })).toBeNull();
  });

  it("only takes a photo moved by the hand: nothing shows big", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");
    throwPile(await screen.findByRole("link", { name: "Nos souvenirs" }), 400, -300);
    const photo = (await screen.findByRole("dialog")).querySelector(".table-photo")!;

    fireEvent.pointerDown(photo, { ...mouse, clientX: 500, clientY: 300 });
    fireEvent.pointerMove(photo, { ...mouse, clientX: 560, clientY: 330 });
    fireEvent.pointerUp(photo, { ...mouse, clientX: 560, clientY: 330 });
    expect(screen.queryByRole("button", { name: "Reposer la photo" })).toBeNull();
  });

  it("go back in their pile with Escape, or the cross; a big one first goes back down", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");
    const pile = await screen.findByRole("link", { name: "Nos souvenirs" });
    throwPile(pile, 400, -300);
    const photo = (await screen.findByRole("dialog")).querySelector(".table-photo")!;
    fireEvent.pointerDown(photo, { ...mouse, clientX: 500, clientY: 300 });
    fireEvent.pointerUp(photo, { ...mouse, clientX: 500, clientY: 300 });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Reposer la photo" })).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    // The keyboard goes on from the pile it came from.
    expect(document.activeElement).toBe(pile);

    throwPile(pile, 400, -300);
    fireEvent.click(await screen.findByRole("button", { name: "Ranger les photos dans leur tas" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("are not thrown from too near their corner, nor by a finger: the pile stays shut", async () => {
    serve({ "GET /api/calendar": calendarData });
    openApp("/");
    const pile = await screen.findByRole("link", { name: "Nos souvenirs" });

    throwPile(pile, 40, -30);
    throwPile(pile, 400, -300, "touch");
    expect(screen.queryByRole("dialog")).toBeNull();
    // The drag was no click: it opened nothing.
    expect(window.location.pathname).toBe("/");
  });

  it("spread her souvenirs too, as she kept them", async () => {
    serve({ "GET /api/calendar": { ...calendarData, souvenirs } });
    openApp("/");
    throwPile(await screen.findByRole("link", { name: "Mes souvenirs" }), 400, -300);

    const table = await screen.findByRole("dialog", { name: "Mes souvenirs" });
    await waitFor(() => expect(sources(table)).toEqual(souvenirs.map((s) => s.thumb).sort()));
  });
});
