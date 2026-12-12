// "Mon souvenir", from her open case: composing the picture, then seeing
// the one kept. The drawing itself needs a real canvas: it is faked.

import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CaseDetail } from "../api/types";
import { captureInputOf, drawCase, shareCapture } from "../lib/capture";
import { calendarData, emptyReply, openCase } from "../testing/data";
import { openApp } from "../testing/openApp";
import { refusal, serve } from "../testing/server";

vi.mock("../lib/capture", async (original) => ({
  ...(await original<typeof import("../lib/capture")>()),
  drawCase: vi.fn(),
  toJpeg: async () => new Blob(["picture"]),
  shareCapture: vi.fn(),
}));

const SOUVENIR = "/api/souvenirs/1?v=1";
const kept: CaseDetail = { ...openCase, reply: { ...emptyReply, souvenir: { url: SOUVENIR, at: emptyReply.at } } };

const pages = { "GET /api/calendar": calendarData, "POST /api/cases/1/open": openCase };
const makeButton = () => screen.findByRole<HTMLButtonElement>("button", { name: "Faire mon souvenir" });
const downloadButton = () => screen.findByRole<HTMLButtonElement>("button", { name: "Télécharger" });

/** Opens "Mon souvenir" on case 1, once its picture is there. */
async function openSouvenir() {
  const user = openApp("/case/1");
  await user.click(await screen.findByRole("button", { name: "Mon souvenir" }));
  return user;
}

/** What the picture was last drawn with. */
const lastDrawn = () => vi.mocked(drawCase).mock.lastCall?.[0] as ReturnType<typeof captureInputOf>;

beforeEach(() => {
  const box = { left: 0, top: 0, width: 0.2, height: 0.2 };
  vi.mocked(drawCase)
    .mockReset()
    .mockResolvedValue({ canvas: document.createElement("canvas"), slots: [box, box, box] });
  vi.mocked(shareCapture).mockReset().mockResolvedValue();
});

describe("composing her souvenir", () => {
  it("keeps the picture, shares it, then shows the one kept", async () => {
    const calls = serve({ ...pages, "POST /api/cases/1/souvenir": kept, [`GET ${SOUVENIR}`]: () => new Response("kept") });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.click(await makeButton());

    const shown = await screen.findByAltText("Ton souvenir de la case 1");
    expect(shown.getAttribute("src")).toBe(SOUVENIR);
    expect(shareCapture).toHaveBeenCalledOnce();
    const sent = calls.find((c) => c.route === "POST /api/cases/1/souvenir")?.body as FormData;
    expect(sent.get("souvenir")).toBeInstanceOf(File);
  });

  it("says so when it could not be kept, and lets her try again", async () => {
    serve({ ...pages, "POST /api/cases/1/souvenir": () => refusal(500, "server_error") });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.click(await makeButton());

    expect(await screen.findByText("Ton souvenir n'a pas pu être fait, réessaie.")).toBeTruthy();
    expect((await makeButton()).disabled).toBe(false);
  });

  it("swaps a photo of the collage for another", async () => {
    serve(pages);
    const user = await openSouvenir();
    await user.click(await screen.findByRole("button", { name: "Enlever la photo de la place 2" }));
    await waitFor(() => expect(lastDrawn().beside[1]).toBeNull());

    const placed = lastDrawn().beside.map((p) => p?.title);
    const other = calendarData.memories.find((m) => !placed.includes(m.title))!;
    await user.click(screen.getByRole("button", { name: `Ajouter « ${other.title} »` }));
    await waitFor(() => expect(lastDrawn().beside[1]?.title).toBe(other.title));
  });

  it("writes her word on the picture, and keeps it as the window closes", async () => {
    const calls = serve({ ...pages, "PUT /api/cases/1/reply": { ...openCase, reply: { ...emptyReply, word: "Merci !" } } });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.type(screen.getByRole("textbox", { name: "Ton mot" }), "Merci !");
    await waitFor(() => expect(lastDrawn().word).toBe("Merci !"));

    await user.click(screen.getByRole("checkbox", { name: "Écrire mon mot sous l'image" }));
    await waitFor(() => expect(lastDrawn().word).toBe(""));

    await user.click(screen.getByRole("button", { name: "Fermer" }));
    await waitFor(() => expect(calls.at(-1)).toEqual({ route: "PUT /api/cases/1/reply", body: { heart: false, word: "Merci !" } }));
    expect(screen.queryByRole("dialog", { name: "Ton souvenir" })).toBeNull();
  });
});

describe("the souvenir she kept", () => {
  it("can be downloaded again, not made again", async () => {
    serve({ ...pages, "POST /api/cases/1/open": kept, [`GET ${SOUVENIR}`]: () => new Response("kept") });
    const user = await openSouvenir();
    const download = await downloadButton();
    await waitFor(() => expect(download.disabled).toBe(false));
    await user.click(download);

    expect(shareCapture).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Faire mon souvenir" })).toBeNull();
  });

  it("says so when its picture cannot be fetched", async () => {
    serve({ ...pages, "POST /api/cases/1/open": kept, [`GET ${SOUVENIR}`]: () => refusal(404, "not_found") });
    await openSouvenir();

    expect(await screen.findByText("Le téléchargement n'a pas marché, réessaie.")).toBeTruthy();
    expect((await downloadButton()).disabled).toBe(true);
  });
});
