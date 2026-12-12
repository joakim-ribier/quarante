import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { adminCase, adminCases, loggedIn } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, refusal, serve } from "../../testing/server";

const pages = { ...loggedIn, "GET /api/admin/cases": adminCases };
/** The numbers of the cases listed, from where they lead. */
const listed = () =>
  screen
    .getAllByRole("link")
    .map((a) => a.getAttribute("href")?.match(/^\/admin\/cases\/(\d+)$/)?.[1])
    .filter(Boolean);

beforeEach(() => localStorage.clear());

/** Drags the gift of a case onto another. The browser's layout is missing
 *  here: what lies under the pointer is told. */
const drag = (from: HTMLElement, to: HTMLElement) => {
  document.elementsFromPoint = () => [to];
  const mouse = { pointerId: 1, pointerType: "mouse", button: 0 };
  fireEvent.pointerDown(from, { ...mouse, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(from, { ...mouse, clientX: 50, clientY: 50 });
  const hint = document.querySelector(".held-hint")?.textContent;
  fireEvent.pointerUp(from, { ...mouse, clientX: 50, clientY: 50 });
  return hint;
};

describe("the admin's cases", () => {
  it("shows where each stands", async () => {
    serve(pages);
    openApp("/admin");

    await screen.findByRole("link", { name: "Case 1, Un livre : Ouverte le 1 déc., 09:00 · message" });
    expect(screen.getByRole("link", { name: "Case 2, Un dîner : Prête, pas encore ouverte" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Case 3, Un concert : Pas activée" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Les cases · 1 / 3 ouvertes" })).toBeTruthy();
  });

  it("filters the list, and opens as a list the next time", async () => {
    serve(pages);
    const user = openApp("/admin");

    await screen.findByRole("link", { name: /^Case 1/ });
    await user.click(screen.getByRole("button", { name: "Liste" }));
    expect(listed()).toEqual(["1", "2", "3"]);
    await user.click(screen.getByRole("button", { name: "À venir" }));
    expect(listed()).toEqual(["2", "3"]);
    await user.click(screen.getByRole("button", { name: "Ouvertes" }));
    expect(listed()).toEqual(["1"]);

    await user.click(screen.getByRole("link", { name: /Un livre/ }));
    await user.click(await screen.findByRole("link", { name: "Toutes les cases" }));
    expect(screen.getByRole("button", { name: "Liste" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("says so when they could not load", async () => {
    serve({ ...pages, "GET /api/admin/cases": () => refusal(500, "server_error") });
    openApp("/admin");

    expect(await screen.findByText("Erreur du serveur.")).toBeTruthy();
  });
});

describe("a gift dragged onto another case", () => {
  const [opened, active, planned] = adminCases;
  const cases = [opened, active, planned, adminCase(4, { title: "Un livre rare" }), adminCase(5)];
  const tile = (n: number) => screen.findByRole("link", { name: new RegExp(`^Case ${n}\\b`) });

  it.each([
    { to: 4, hint: "Échanger avec la case 4", done: "Cadeaux des cases 3 et 4 échangés." },
    { to: 5, hint: "Mettre dans la case 5", done: "Cadeau déplacé de la case 3 à la case 5." },
  ])("goes to case $to", async ({ to, hint, done }) => {
    const after = cases.map((c) => (c.n === to ? { ...c, title: "Le concert arrivé" } : c));
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/3/swap": after });
    openApp("/admin");

    expect(drag(await tile(3), await tile(to))).toBe(hint);
    expect(await screen.findByText(done)).toBeTruthy();
    expect(changes(calls)).toEqual([{ route: "POST /api/admin/cases/3/swap", body: { with: to } }]);
    expect((await tile(to)).textContent).toContain("Le concert arrivé");
  });

  it("shows the two cases waiting while the server answers, or refuses", async () => {
    let answer = (_: Response) => {};
    const slow = () => new Promise<Response>((resolve) => (answer = resolve));
    serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/3/swap": slow });
    openApp("/admin");
    const busy = () => [...document.querySelectorAll("[aria-busy]")].map((e) => e.getAttribute("data-drop"));

    drag(await tile(3), await tile(5));
    await waitFor(() => expect(busy()).toEqual(["3", "5"]));
    answer(refusal(500, "server_error"));
    expect(await screen.findByText("Erreur du serveur.")).toBeTruthy();
    expect(busy()).toEqual([]);
  });

  it("stays where it is when one of the two is activated", async () => {
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases });
    openApp("/admin");

    expect(drag(await tile(3), await tile(2))).toBe("Case 2 activée : désactive-la d'abord");
    expect(drag(await tile(2), await tile(5))).toBe("Case 2 activée : désactive-la d'abord");
    expect(changes(calls)).toEqual([]);
  });

  it("is dragged in the list too", async () => {
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/3/swap": cases });
    const user = openApp("/admin");
    await tile(1);
    await user.click(screen.getByRole("button", { name: "Liste" }));

    drag(screen.getByRole("link", { name: /Un concert/ }), screen.getByRole("link", { name: /Un livre rare/ }));
    expect(await screen.findByText("Cadeaux des cases 3 et 4 échangés.")).toBeTruthy();
    expect(changes(calls)).toHaveLength(1);
  });
});
