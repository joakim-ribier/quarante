// The browser's own work on a photo (reading it, shrinking it, loading it)
// needs a real canvas: it is faked.

import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fileHash } from "../../lib/upload";
import { loggedIn, mailSettings, calendarData, memory } from "../../testing/data";
import { addEmoji, openApp } from "../../testing/openApp";
import { changes, refusal, serve } from "../../testing/server";

vi.mock("../../lib/image", async (original) => ({
  ...(await original<typeof import("../../lib/image")>()),
  preparePhoto: async () => ({ photo: new Blob(["small"]), meta: { takenAt: "", source: "" } }),
  loadImage: async () => ({ naturalWidth: 400, naturalHeight: 300 }),
}));

const pages = { ...loggedIn, "GET /api/admin/settings": calendarData.settings, "GET /api/admin/mail": mailSettings };
// The newest first: the order they show in.
const memories = [memory("a", { takenAt: "2020-07-14", place: "Cassis" }), memory("b", { takenAt: "2019-01-01", title: "Lyon" })];
const button = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });
const photo = (name: string) => new File([name], name, { type: "image/jpeg" });

describe("the collage", () => {
  it("saves a photo's words on the way to the next", async () => {
    const calls = serve({
      ...pages,
      "GET /api/admin/memories": memories,
      "PUT /api/admin/memories/a": [{ ...memories[0], title: "Cassis" }, memories[1]],
    });
    const user = openApp("/admin/reglages/souvenirs");

    await user.click(await button("Cadrer la photo 1"));
    await user.click(await button("Titre « Cassis »"));
    await user.click(await button("Photo suivante"));

    expect(await screen.findByText("2 / 2")).toBeTruthy();
    expect(changes(calls)).toHaveLength(1);
    expect(changes(calls)[0].body).toMatchObject({ title: "Cassis", when: "" });

    // Nothing changed on this one: going back saves nothing.
    await user.click(await button("Photo précédente"));
    expect(await screen.findByText("1 / 2")).toBeTruthy();
    expect(changes(calls)).toHaveLength(1);
  });

  it("takes an emoji in a photo's title", async () => {
    const calls = serve({ ...pages, "GET /api/admin/memories": memories, "PUT /api/admin/memories/b": memories });
    const user = openApp("/admin/reglages/souvenirs");

    await user.click(await button("Cadrer la photo 2"));
    await addEmoji(user, "Titre", "🌴");
    await user.click(await button("OK"));

    await waitFor(() => expect(changes(calls)).toHaveLength(1));
    expect(changes(calls)[0].body).toMatchObject({ title: "Lyon🌴" });
  });

  it("shows only the photos without a title", async () => {
    serve({ ...pages, "GET /api/admin/memories": memories });
    const user = openApp("/admin/reglages/souvenirs");

    await user.click(await button("Sans titre (1)"));
    expect(screen.getAllByRole("button", { name: /^Cadrer la photo/ })).toHaveLength(1);
  });

  it("offers her caption as a title, kept only once saved", async () => {
    const hers = memory("c", { herCaption: "Nous deux" });
    const calls = serve({
      ...pages,
      "GET /api/admin/memories": [hers],
      "PUT /api/admin/memories/c": [{ ...hers, title: "Nous deux", herCaption: undefined }],
    });
    const user = openApp("/admin/reglages/souvenirs");

    const frame = await button("Cadrer la photo 1");
    expect(frame.textContent).toContain("« Nous deux » ?");
    await user.click(frame);
    await user.click(await button("Sa légende « Nous deux »"));
    await user.click(await button("OK"));

    await waitFor(() => expect(changes(calls).at(-1)?.body).toMatchObject({ title: "Nous deux" }));
  });

  it("adds photos, leaving aside those already there, and names those that failed", async () => {
    const known = photo("known.jpg");
    const added = [...memories, memory("c")];
    let sent = 0;
    const calls = serve({
      ...pages,
      "GET /api/admin/memories": [...memories.slice(0, 1), { ...memories[1], source: await fileHash(known) }],
      "POST /api/admin/memories": () => (++sent === 1 ? added : refusal(400, "photo_invalid")),
    });
    const user = openApp("/admin/reglages/souvenirs");

    await user.upload(await screen.findByLabelText("Ajouter des photos (2)"), [known, photo("new.jpg"), photo("broken.jpg")]);
    const report = await screen.findByText(/^1 photo ajoutée\./);
    expect(report.textContent).toContain("1 photo était déjà là");
    expect(report.textContent).toContain("broken.jpg");
    expect(changes(calls)).toHaveLength(2);
    expect(await screen.findByLabelText("Ajouter des photos (3)")).toBeTruthy();
  });

  it("says whether the server can name the towns, and how many it knows", async () => {
    serve({ ...pages, "GET /api/admin/memories": memories, "GET /api/admin/status": { towns: 1200 } });
    openApp("/admin/reglages/souvenirs");
    expect((await screen.findByText(/villes connues/)).textContent).toMatch(/1\s200 villes connues/);
  });

  it("says that the list of towns is missing", async () => {
    serve({ ...pages, "GET /api/admin/memories": memories, "GET /api/admin/status": { towns: 0 } });
    openApp("/admin/reglages/souvenirs");
    expect(await screen.findByText(/la liste des villes n'est pas installée/)).toBeTruthy();
  });

  it("says how many photos have their thumbnail, and warns when some have none", async () => {
    serve({ ...pages, "GET /api/admin/memories": memories, "GET /api/admin/status": { towns: 0 } });
    openApp("/admin/reglages/souvenirs");
    const all = await screen.findByText(/Miniatures/);
    expect(all.textContent).toBe("Miniatures : 2/2.");
    expect(all.className).toContain("info");
    cleanup();

    const one = [memories[0], { ...memories[1], hasThumb: false }];
    serve({ ...pages, "GET /api/admin/memories": one, "GET /api/admin/status": { towns: 0 } });
    openApp("/admin/reglages/souvenirs");
    const missing = await screen.findByText(/Miniatures/);
    expect(missing.textContent).toMatch(/^Miniatures : 1\/2\. Le serveur n'a pas pu/);
    expect(missing.className).toContain("error");
  });

  it("shows the thumbnails in its grid", async () => {
    serve({ ...pages, "GET /api/admin/memories": memories, "GET /api/admin/status": { towns: 0 } });
    openApp("/admin/reglages/souvenirs");
    const tile = await button("Cadrer la photo 1");
    await waitFor(() => expect(tile.querySelector("img")?.getAttribute("src")).toBe(memories[0].thumb));
  });

  it("is emptied only once the word is typed", async () => {
    const calls = serve({ ...pages, "GET /api/admin/memories": memories, "DELETE /api/admin/memories": [] });
    const user = openApp("/admin/reglages/souvenirs");

    await user.click(await button("Tout retirer"));
    const dialog = within(screen.getByRole("dialog"));
    const confirm = dialog.getByRole<HTMLButtonElement>("button", { name: "Retirer les 2 photos" });
    expect(confirm.disabled).toBe(true);
    await user.type(dialog.getByRole("textbox"), "retirer");
    expect(changes(calls)).toEqual([]);
    await user.click(confirm);

    expect(await screen.findByText("Pêle-mêle vidé.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Cadrer la photo/ })).toBeNull());
  });
});
