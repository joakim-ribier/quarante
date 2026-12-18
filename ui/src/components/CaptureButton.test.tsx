// "Mon souvenir", from her open case: composing the picture, then seeing
// the one kept. The drawing itself needs a real canvas: it is faked.

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CaseDetail, Recipe } from "../api/types";
import { captureInputOf, drawCase, shareCapture } from "../lib/capture";
import { CENTERED } from "../lib/frame";
import { calendarData, emptyReply, openCase } from "../testing/data";
import { openApp } from "../testing/openApp";
import { refusal, serve } from "../testing/server";

vi.mock("../lib/capture", async (original) => ({
  ...(await original<typeof import("../lib/capture")>()),
  drawCase: vi.fn(),
  toJpeg: async () => new Blob(["picture"]),
  shareCapture: vi.fn(),
}));

// Her photo's reading and shrinking need a real canvas.
vi.mock("../lib/image", async (original) => ({
  ...(await original<typeof import("../lib/image")>()),
  preparePhoto: async () => ({ photo: new Blob(["small"]), meta: { takenAt: "", source: "" } }),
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

  it("keeps the picture's place while it is drawn", async () => {
    serve(pages);
    vi.mocked(drawCase).mockReturnValue(new Promise(() => {}));
    await openSouvenir();

    expect((await screen.findByRole("status")).textContent).toBe("Un instant…");
    expect(document.querySelector(".composer-wait")).toBeTruthy();
    expect((await makeButton()).disabled).toBe(true);
  });

  it("says so when it could not be kept, and lets her try again", async () => {
    serve({ ...pages, "POST /api/cases/1/souvenir": () => refusal(500, "server_error") });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.click(await makeButton());

    expect(await screen.findByText("Ton souvenir n'a pas pu être fait, réessaie.")).toBeTruthy();
    expect((await makeButton()).disabled).toBe(false);
  });

  it("says which of her words the server refused", async () => {
    serve({
      ...pages,
      "POST /api/cases/1/souvenir": () => Response.json({ error: "field_too_long", params: { field: "caption" } }, { status: 400 }),
    });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.click(await makeButton());

    expect(await screen.findByText("Une légende : trop long.")).toBeTruthy();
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

describe("what she writes on the picture", () => {
  it("dates it the case's day until she gives the gift's, and captions its photos", async () => {
    serve(pages);
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    expect(lastDrawn().date).toBe(openCase.date);
    expect(lastDrawn().giftCaption).toBe("");

    fireEvent.change(screen.getByLabelText("Le jour du cadeau"), { target: { value: "2026-12-05" } });
    await user.type(screen.getByRole("textbox", { name: "Légende du cadeau" }), "Le grand jour");
    const first = screen.getByRole<HTMLInputElement>("textbox", { name: "Légende de la photo 1" });
    expect(first.value).toBe(lastDrawn().beside[0]?.title);
    await user.clear(first);
    await user.type(first, "Nous deux");

    await waitFor(() => expect(lastDrawn().beside[0]?.title).toBe("Nous deux"));
    expect(lastDrawn().date).toBe("2026-12-05");
    expect(lastDrawn().giftCaption).toBe("Le grand jour");
  });

  it("sends what it was drawn from with it, to draw it again some day", async () => {
    const calls = serve({ ...pages, "POST /api/cases/1/souvenir": kept, [`GET ${SOUVENIR}`]: () => new Response("kept") });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.type(screen.getByRole("textbox", { name: "Légende du cadeau" }), "Le grand jour");
    await waitFor(() => expect(lastDrawn().giftCaption).toBe("Le grand jour"));
    const placed = lastDrawn().beside;
    await user.click(await makeButton());
    await screen.findByAltText("Ton souvenir de la case 1");

    const sent = calls.find((c) => c.route === "POST /api/cases/1/souvenir")?.body as FormData;
    const recipe = JSON.parse(String(sent.get("recipe"))) as Recipe;
    expect(recipe).toMatchObject({ day: openCase.date, giftCaption: "Le grand jour", word: "", theme: expect.any(String) });
    expect(recipe.beside.map((p) => p?.photo ?? null)).toEqual(placed.map((p) => p?.id ?? null));
    expect(recipe.beside[0]?.caption).toBe(placed[0]?.title);
  });
});

describe("the photos laid by the gift", () => {
  const memories = calendarData.memories.map((m) => ({ ...m, takenAt: { Rome: openCase.date, Oslo: "2026-12-05" }[m.title] ?? "" }));
  const withDays = { ...pages, "GET /api/calendar": { ...calendarData, memories } };

  it("starts with the collage's of the gift's day, then lays another day's where she left them", async () => {
    serve(withDays);
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    expect(lastDrawn().beside[0]?.title).toBe("Rome");

    const second = screen.getByRole<HTMLInputElement>("textbox", { name: "Légende de la photo 2" });
    await user.clear(second);
    await user.type(second, "La mienne");
    fireEvent.change(screen.getByLabelText("Le jour du cadeau"), { target: { value: "2026-12-05" } });

    await waitFor(() => expect(lastDrawn().beside[0]?.title).toBe("Oslo"));
    expect(lastDrawn().beside[1]?.title).toBe("La mienne");
  });

  it("starts on the day the admin gave the gift, with that day's photos", async () => {
    const given = { ...openCase, giftDay: "2026-12-05" };
    serve({ ...withDays, "POST /api/cases/1/open": given });
    await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");

    expect(screen.getByLabelText<HTMLInputElement>("Le jour du cadeau").value).toBe("2026-12-05");
    expect(lastDrawn().date).toBe("2026-12-05");
    expect(lastDrawn().beside[0]?.title).toBe("Oslo");
  });

  it("starts afresh from a draft with no photo left laid", async () => {
    const emptied = {
      ...openCase,
      reply: { ...emptyReply, draft: { day: "2026-12-05", giftCaption: "Le grand jour", beside: [null, null, null] } },
    };
    serve({ ...withDays, "POST /api/cases/1/open": emptied });
    await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");

    expect(lastDrawn().beside[0]?.title).toBe("Oslo");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Légende du cadeau" }).value).toBe("Le grand jour");
  });

  it("offers the collage's most recently taken first, those of no known day last", async () => {
    serve(withDays);
    await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");

    const offered = screen.getAllByRole("button", { name: /^Ajouter/ }).map((b) => b.getAttribute("aria-label"));
    expect(offered).toEqual(["Oslo", "Rome", "Tahiti", "Lyon"].map((title) => `Ajouter « ${title} »`));
  });

  it("shows how far her photos are sent", async () => {
    let answer = (_: Response) => {};
    const slow = () => new Promise<Response>((resolve) => (answer = resolve));
    serve({ ...pages, "POST /api/cases/1/reply/photos": slow });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    const photo = new File(["a"], "a.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("+ Tes photos du moment"), photo);

    expect(await screen.findByRole("progressbar", { name: "Envoi de ta photo" })).toBeTruthy();
    answer(Response.json({ ...openCase, reply: { ...emptyReply, photos: [{ id: "a", url: "/api/reply-photos/1/a", crop: CENTERED }] } }));
    await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
  });
});

describe("her souvenir not made yet", () => {
  it("keeps what she wrote and laid as the window closes", async () => {
    const calls = serve({ ...pages, "PUT /api/cases/1/reply": openCase });
    const user = await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");
    await user.type(screen.getByRole("textbox", { name: "Légende du cadeau" }), "Le grand jour");
    await user.click(screen.getByRole("button", { name: "Enlever la photo de la place 3" }));
    const laid = lastDrawn().beside;
    await user.click(screen.getByRole("button", { name: "Fermer" }));

    await waitFor(() => expect(calls.at(-1)?.route).toBe("PUT /api/cases/1/reply"));
    expect(calls.at(-1)?.body).toEqual({
      heart: false,
      word: "",
      draft: {
        day: "",
        giftCaption: "Le grand jour",
        beside: [{ photo: laid[0]!.id, caption: laid[0]!.title }, { photo: laid[1]!.id, caption: laid[1]!.title }, null],
      },
    });
  });

  it("is taken up where she left it", async () => {
    const [first] = calendarData.memories;
    const draft = {
      day: "2026-12-05",
      giftCaption: "Le grand jour",
      beside: [null, { photo: first.id, caption: "Nous deux" }, { photo: "gone", caption: "" }],
    };
    serve({ ...pages, "POST /api/cases/1/open": { ...openCase, reply: { ...emptyReply, draft } } });
    await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");

    expect(lastDrawn().date).toBe("2026-12-05");
    expect(lastDrawn().giftCaption).toBe("Le grand jour");
    expect(lastDrawn().beside.map((p) => p && { id: p.id, title: p.title })).toEqual([null, { id: first.id, title: "Nous deux" }, null]);
  });

  it("shows her photo once, though it joined the collage", async () => {
    const [first] = calendarData.memories;
    const hers = { id: first.id, url: "/api/reply-photos/1/" + first.id, crop: first.crop };
    serve({ ...pages, "POST /api/cases/1/open": { ...openCase, reply: { ...emptyReply, photos: [hers] } } });
    await openSouvenir();
    await screen.findByAltText("L'image souvenir de la case 1");

    expect(screen.getAllByRole("button", { name: /^Ajouter/ })).toHaveLength(calendarData.memories.length);
    expect(lastDrawn().beside.filter((p) => p?.id === first.id)).toHaveLength(1);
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
