// The souvenir's drawing needs a real canvas: it is faked.

import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { adminCases, calendarData, loggedIn, mailSettings } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, refusal, serve } from "../../testing/server";

vi.mock("../../lib/capture", async (original) => ({
  ...(await original<typeof import("../../lib/capture")>()),
  drawCase: async () => ({ slots: [] }),
  toJpeg: async () => new Blob(["picture"]),
}));

const { settings } = calendarData;
const pages = { ...loggedIn, "GET /api/admin/settings": settings, "GET /api/admin/mail": mailSettings };
const button = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });
const tab = (name: string) => screen.findByRole("link", { name });

describe("the settings", () => {
  it("open on her, whatever the address asks for", async () => {
    serve(pages);
    openApp("/admin/reglages/inconnu");

    expect(await screen.findByLabelText("Pour qui")).toBeTruthy();
    expect(window.location.pathname).toBe("/admin/reglages/elle");
  });

  it("keep what was typed from one tab to the other, and save it whole", async () => {
    const calls = serve({ ...pages, "PUT /api/admin/settings": settings });
    const user = openApp("/admin/reglages/elle");

    await user.click(await button("English"));
    await user.click(await tab("De ta part"));
    await user.type(await screen.findByLabelText("De la part de"), " et Tom");
    await user.click(await button("Enregistrer"));

    expect(await screen.findByText("Enregistré.")).toBeTruthy();
    // Her address was not touched: it is not sent.
    expect(changes(calls)).toEqual([{ route: "PUT /api/admin/settings", body: { ...settings, lang: "en", sender: "Paul et Tom" } }]);
  });

  it("save her address too when it changed", async () => {
    const calls = serve({
      ...pages,
      "PUT /api/admin/settings": settings,
      "PUT /api/admin/mail": { ...mailSettings, to: "new@example.org" },
    });
    const user = openApp("/admin/reglages/elle");

    const address = await screen.findByLabelText<HTMLInputElement>("Son adresse mail");
    await user.clear(address);
    await user.type(address, "new@example.org");
    await user.click(await button("Enregistrer"));

    await screen.findByText("Enregistré.");
    expect(changes(calls).at(-1)).toEqual({ route: "PUT /api/admin/mail", body: { to: "new@example.org" } });
  });

  it("keep the draft when the server refuses it", async () => {
    serve({ ...pages, "PUT /api/admin/settings": () => refusal(500, "server_error") });
    const user = openApp("/admin/reglages/toi");

    const sender = await screen.findByLabelText<HTMLInputElement>("De la part de");
    await user.type(sender, " et Tom");
    await user.click(await button("Enregistrer"));

    expect(await screen.findByText("Erreur du serveur.")).toBeTruthy();
    expect(sender.value).toBe("Paul et Tom");
  });
});

describe("a text not written yet", () => {
  const blank = { ...settings, recipient: "", subtitle: "", note: "", signature: "", startDate: "1970-01-01" };

  it("says what she sees in its place, until it is written", async () => {
    serve({ ...pages, "GET /api/admin/settings": blank });
    const user = openApp("/admin/reglages/elle");

    expect(await screen.findByText("Vide : elle voit « [QUI] » à la place, sur son calendrier.")).toBeTruthy();
    expect(screen.getByText("Pas encore choisi : elle voit « 1 janv. 1970 » à la place, sur son calendrier.")).toBeTruthy();
    await user.type(screen.getByLabelText("Pour qui"), "Léa");
    expect(screen.queryByText(/« \[QUI\] »/)).toBeNull();

    await user.click(await tab("De ta part"));
    expect(await screen.findByText("Vide : elle voit « [SIGNATURE] » à la place, sur son calendrier.")).toBeTruthy();
    await user.click(await tab("Calendrier"));
    expect(await screen.findByText("Vide : elle voit « [SOUS-TITRE] » à la place, sur son calendrier.")).toBeTruthy();
    expect(screen.getByText(/Vide : elle voit « \[LE MOT MANUSCRIT\] »/)).toBeTruthy();
  });

  it("says nothing once written", async () => {
    serve({ ...pages, "GET /api/admin/settings": { ...settings, subtitle: "Un an", note: "Pour toi", signature: "Paul" } });
    const user = openApp("/admin/reglages/elle");

    await screen.findByLabelText("Pour qui");
    expect(screen.queryByText(/elle voit/)).toBeNull();
    await user.click(await tab("Calendrier"));
    await screen.findByText("Sous-titre");
    expect(screen.queryByText(/elle voit/)).toBeNull();
  });
});

describe("the mails' settings", () => {
  it("say so when the server sends none", async () => {
    serve({ ...pages, "GET /api/admin/mail": { ...mailSettings, canSend: false } });
    openApp("/admin/reglages/mails");

    expect(await screen.findByText(/^Le serveur n'envoie pas de mail/)).toBeTruthy();
    expect(screen.queryByLabelText("Adresse d'essai")).toBeNull();
  });

  it("save the sender's name on its own", async () => {
    const calls = serve({ ...pages, "PUT /api/admin/mail/from": { ...mailSettings, from: "Tes 40 ans" } });
    const user = openApp("/admin/reglages/mails");

    const name = await screen.findByLabelText("Nom de l'expéditeur");
    await user.clear(name);
    await user.type(name, "Tes 40 ans");
    await user.click(await button("Enregistrer"));

    expect(await screen.findByText("Nom d'expéditeur enregistré.")).toBeTruthy();
    expect(changes(calls)).toEqual([{ route: "PUT /api/admin/mail/from", body: { from: "Tes 40 ans" } }]);
  });

  it("send the two tests to the address typed, not hers", async () => {
    const calls = serve({
      ...pages,
      "GET /api/admin/cases/1": adminCases[0],
      "GET /api/admin/calendar": calendarData,
      "POST /api/admin/mail/test": undefined,
      "POST /api/admin/mail/test/souvenir": undefined,
    });
    const user = openApp("/admin/reglages/mails");

    const reminder = await button("Essai du rappel");
    expect(reminder.disabled).toBe(true);
    await user.type(screen.getByLabelText("Adresse d'essai"), "me@example.org");
    await user.click(reminder);
    await screen.findByText("Rappel d'essai envoyé à me@example.org.");
    await user.click(await button("Essai du souvenir"));
    await screen.findByText("Souvenir d'essai envoyé à me@example.org.");

    const [first, second] = changes(calls);
    expect(first.body).toEqual({ to: "me@example.org" });
    await waitFor(() => expect((second.body as FormData).get("to")).toBe("me@example.org"));
  });
});
