import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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

describe("a case intercaled in the grid", () => {
  const [opened, active, planned] = adminCases;
  const cases = [opened, active, planned, adminCase(4, { title: "Un livre rare" }), adminCase(5)];
  const tile = (n: number) => screen.findByRole("link", { name: new RegExp(`^Case ${n}\\b`) });

  it("lists every case that moves, and frees the one picked", async () => {
    const after = [opened, adminCase(2), { ...active, n: 3 }, { ...planned, n: 4 }, adminCase(5, { title: "Un livre rare" })];
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/2/insert": after });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Intercaler" }));
    await user.click(await tile(2));
    const dialog = await screen.findByRole("dialog");
    expect([...dialog.querySelectorAll(".insert-moves li")].map((li) => li.textContent)).toEqual([
      "2→3Un dîner10 déc. · activée",
      "3→4Un concert19 déc.",
      "4→5Un livre rareSans date",
      "2Vide, pour ton nouveau cadeausans date : à toi de lui en donner une",
    ]);
    await user.click(within(dialog).getByRole("button", { name: "Intercaler" }));

    expect(await screen.findByText("Case 2 libérée : les suivantes ont avancé d'une case. Donne-lui une date.")).toBeTruthy();
    expect(changes(calls)).toEqual([{ route: "POST /api/admin/cases/2/insert", body: undefined }]);
    expect((await tile(5)).textContent).toContain("Un livre rare");
    expect(screen.getByRole("button", { name: "Intercaler" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("says why a case cannot be freed, and asks nothing", async () => {
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Intercaler" }));
    await user.click(await tile(1));
    expect(await screen.findByText("Elle a déjà ouvert la case 1 : impossible d'intercaler avant elle.")).toBeTruthy();
    await user.click(await tile(5));
    expect(await screen.findByText("Cette case est déjà vide.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(changes(calls)).toEqual([]);
  });

  it("shows a bar while the server works", async () => {
    let answer = (_: Response) => {};
    const slow = () => new Promise<Response>((resolve) => (answer = resolve));
    serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/3/insert": slow });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Intercaler" }));
    await user.click(await tile(3));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Intercaler" }));
    expect(await screen.findByRole("progressbar", { name: "Décalage des cases…" })).toBeTruthy();
    answer(Response.json({ error: "insert_no_room", params: { n: 3 } }, { status: 409 }));
    expect(await screen.findByText("Aucune case vide après la case 3 : rien ne peut avancer.")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});

describe("an empty case removed in the grid", () => {
  const [opened, active, planned] = adminCases;
  const cases = [opened, adminCase(2, { date: "2026-12-05" }), { ...active, n: 3 }, { ...planned, n: 4 }, adminCase(5)];
  const tile = (n: number) => screen.findByRole("link", { name: new RegExp(`^Case ${n}\\b`) });

  it("lists every case that moves back, and leaves the last one empty", async () => {
    const after = [opened, { ...active, n: 2 }, { ...planned, n: 3 }, adminCase(4), adminCase(5)];
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/2/remove": after });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Enlever" }));
    await user.click(await tile(2));
    const dialog = await screen.findByRole("dialog");
    expect([...dialog.querySelectorAll(".insert-moves li")].map((li) => li.textContent)).toEqual([
      "2Enlevéesa date disparaît : 5 déc.",
      "3→2Un dîner10 déc. · activée",
      "4→3Un concert19 déc.",
      "4Vide, à la place de la dernièresans date",
    ]);
    await user.click(within(dialog).getByRole("button", { name: "Enlever" }));

    expect(await screen.findByText("Case 2 enlevée : les suivantes ont reculé d'une case.")).toBeTruthy();
    expect(changes(calls)).toEqual([{ route: "POST /api/admin/cases/2/remove", body: undefined }]);
    expect((await tile(2)).textContent).toContain("Un dîner");
    expect(screen.getByRole("button", { name: "Enlever" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("says why a case cannot be removed, and asks nothing", async () => {
    const calls = serve({ ...loggedIn, "GET /api/admin/cases": cases });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Enlever" }));
    await user.click(await tile(3));
    expect(await screen.findByText("Cette case contient un cadeau : vide-la d'abord pour l'enlever.")).toBeTruthy();
    await user.click(await tile(5));
    expect(await screen.findByText("Aucun cadeau juste après cette case : rien ne peut reculer.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(changes(calls)).toEqual([]);
  });

  it("shows the server's refusal, the bar gone", async () => {
    let answer = (_: Response) => {};
    const slow = () => new Promise<Response>((resolve) => (answer = resolve));
    serve({ ...loggedIn, "GET /api/admin/cases": cases, "POST /api/admin/cases/2/remove": slow });
    const user = openApp("/admin");

    await tile(1);
    await user.click(screen.getByRole("button", { name: "Enlever" }));
    await user.click(await tile(2));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Enlever" }));
    expect(await screen.findByRole("progressbar", { name: "Décalage des cases…" })).toBeTruthy();
    answer(Response.json({ error: "remove_opened", params: { n: 3 } }, { status: 409 }));
    expect(await screen.findByText("Elle a déjà ouvert la case 3 : elle ne peut pas reculer.")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});
