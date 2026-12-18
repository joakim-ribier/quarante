// The browser's own work on a photo (reading it, shrinking it) needs a real
// canvas: it is faked.

import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminCase } from "../../api/types";
import { calendarData, adminCase, adminCases, emptyReply, loggedIn } from "../../testing/data";
import { DRAWINGS } from "../../lib/giftDrawings";
import { framedPicture } from "../../lib/paperFrame";
import { addEmoji, openApp } from "../../testing/openApp";
import { changes, refusal, serve, type Routes } from "../../testing/server";

vi.mock("../../lib/image", async (original) => ({
  ...(await original<typeof import("../../lib/image")>()),
  preparePhoto: async () => ({ photo: new Blob(["small"]), meta: { takenAt: "", source: "" } }),
}));
vi.mock("../../lib/paperFrame", async (original) => ({
  ...(await original<typeof import("../../lib/paperFrame")>()),
  framedPicture: vi.fn(async () => new File(["framed"], "framed.png")),
  paintPaperFrame: () => undefined,
}));

const [opened, ready, planned] = adminCases;

/** Opens the page of this case, over these routes. */
function openCasePage(c: AdminCase, routes: Routes = {}) {
  const calls = serve({ ...loggedIn, [`GET /api/admin/cases/${c.n}`]: c, ...routes });
  return { calls, user: openApp(`/admin/cases/${c.n}`) };
}

const button = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });

describe("the gift", () => {
  it("is saved as written, once changed", async () => {
    const saved = { ...planned, title: "Un opéra", kind: "Bon à valoir" };
    const { calls, user } = openCasePage(planned, { "PUT /api/admin/cases/3": saved });

    const save = await button("Enregistrer");
    expect(save.disabled).toBe(true);
    const title = screen.getByLabelText("Titre");
    await user.clear(title);
    await user.type(title, "Un opéra");
    await user.click(screen.getByRole("button", { name: "Bon à valoir" }));
    await user.click(save);

    expect(await screen.findByText("Enregistré.")).toBeTruthy();
    expect(changes(calls)).toEqual([
      {
        route: "PUT /api/admin/cases/3",
        body: { date: "2026-12-19", time: "", giftDay: "", title: "Un opéra", message: "", kind: "Bon à valoir" },
      },
    ]);
    expect(save.disabled).toBe(true);
  });

  it("takes the emojis added under its title and its message", async () => {
    const { calls, user } = openCasePage(planned, { "PUT /api/admin/cases/3": planned });

    const save = await button("Enregistrer");
    await addEmoji(user, "Titre", "🎁");
    await addEmoji(user, "Ton mot", "🌹");
    await user.click(save);

    expect(changes(calls)[0].body).toMatchObject({ title: `${planned.title}🎁`, message: `${planned.message}🌹` });
  });

  it("stays as typed when the server refuses it", async () => {
    const { user } = openCasePage(ready, { "PUT /api/admin/cases/2": () => refusal(400, "title_required_while_active") });

    const title = await screen.findByLabelText<HTMLInputElement>("Titre");
    await user.type(title, " aux chandelles");
    await user.click(await button("Enregistrer"));

    expect(await screen.findByText("Désactive la case avant d'effacer son titre.")).toBeTruthy();
    expect(title.value).toBe("Un dîner aux chandelles");
  });
});

describe("when it opens", () => {
  const cases = [planned, adminCase(4, { date: "2026-12-25" }), adminCase(5, { date: "2026-12-25" })];
  const dated = { "GET /api/admin/cases": cases, "PUT /api/admin/cases/3": planned };

  it("is a day picked in a month, which shows the other cases'", async () => {
    const { calls, user } = openCasePage(planned, dated);

    await user.click(await button("S'ouvre le : sam. 19 décembre 2026"));
    const month = within(await screen.findByRole("dialog"));
    expect(await month.findByText("n° 4, 5")).toBeTruthy();
    expect(month.queryByText("n° 3")).toBeNull();
    await user.click(month.getByRole("button", { name: /vendredi 25 décembre/ }));
    await user.click(await button("Enregistrer"));

    await waitFor(() => expect(changes(calls)[0]?.body).toMatchObject({ date: "2026-12-25" }));
  });

  it("is at the hour all share, or its own", async () => {
    const { calls, user } = openCasePage(planned, { ...dated, "GET /api/admin/settings": { ...calendarData.settings, openTime: "19:00" } });
    const pick = async (list: string, option: string) => {
      await user.click(screen.getByRole("combobox", { name: list }));
      await user.click(await screen.findByRole("option", { name: option }));
    };

    expect(await screen.findByText("Heure commune (19:00)")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Minutes" })).toBeNull();
    await pick("Heure", "08");
    await pick("Minutes", "30");
    await user.click(await button("Enregistrer"));
    await waitFor(() => expect(changes(calls)[0]?.body).toMatchObject({ time: "08:30" }));
  });
});

describe("the day the gift takes place", () => {
  it("is the case's until picked, in its month, then saved", async () => {
    const { calls, user } = openCasePage(planned, { "PUT /api/admin/cases/3": planned });

    await user.click(await button("Le cadeau a lieu le : Celui de la case, 19 déc."));
    const month = within(await screen.findByRole("dialog"));
    expect(month.getByText("décembre 2026")).toBeTruthy();
    await user.click(month.getByRole("button", { name: /jeudi 24 décembre/ }));
    await user.click(await button("Enregistrer"));

    await waitFor(() => expect(changes(calls)[0]?.body).toMatchObject({ date: "2026-12-19", giftDay: "2026-12-24" }));
  });

  it("goes back to the case's", async () => {
    const { calls, user } = openCasePage({ ...planned, giftDay: "2026-12-24" }, { "PUT /api/admin/cases/3": planned });

    await user.click(await button("Le cadeau a lieu le : jeu. 24 décembre 2026"));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Le jour de la case" }));
    await user.click(await button("Enregistrer"));

    await waitFor(() => expect(changes(calls)[0]?.body).toMatchObject({ giftDay: "" }));
  });
});

describe("the opening", () => {
  it("needs a title and a date", async () => {
    const { user } = openCasePage(adminCase(4));

    const activate = await button("Activer");
    expect(activate.disabled).toBe(true);
    await user.type(screen.getByLabelText("Titre"), "Un jeu");
    expect(activate.disabled).toBe(true);
    await user.click(await button("S'ouvre le : Choisir une date"));
    await user.click(within(await screen.findByRole("dialog")).getAllByRole("button", { name: /15/ })[0]);
    expect(activate.disabled).toBe(false);
  });

  it("saves what was typed before it activates the case", async () => {
    const active: AdminCase = { ...planned, title: "Un concert !", active: true, status: "waiting" };
    const { calls, user } = openCasePage(planned, {
      "PUT /api/admin/cases/3": { ...planned, title: "Un concert !" },
      "POST /api/admin/cases/3/activate": active,
    });

    await user.type(await screen.findByLabelText("Titre"), " !");
    await user.click(await button("Activer"));

    expect(await button("Désactiver")).toBeTruthy();
    expect(changes(calls).map((c) => c.route)).toEqual(["PUT /api/admin/cases/3", "POST /api/admin/cases/3/activate"]);
  });

  it("is forgotten only once confirmed", async () => {
    const { calls, user } = openCasePage(opened, { "DELETE /api/admin/cases/1/opened": { ...opened, status: "ready", state: "ready" } });
    const ask = async () => {
      await user.click(await button("Oublier l'ouverture (test)"));
      return within(screen.getByRole("dialog", { name: "Oublier l'ouverture de la case 1 ?" }));
    };

    await user.click((await ask()).getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(changes(calls)).toEqual([]);

    await user.click((await ask()).getByRole("button", { name: "Oublier l'ouverture" }));
    expect(await screen.findByText("Ouverture oubliée.")).toBeTruthy();
  });
});

describe("the photo", () => {
  const withPhoto = { ...planned, photo: "/api/admin/photos/3?v=1" };

  it("once sent, is to be framed", async () => {
    const { calls, user } = openCasePage(planned, { "POST /api/admin/cases/3/photo": withPhoto });

    await user.click(await button("Choisir une image"));
    await user.upload(screen.getByLabelText("Choisir une photo"), new File(["photo"], "photo.jpg", { type: "image/jpeg" }));
    expect(await screen.findByRole("dialog", { name: "Cadrer la photo" })).toBeTruthy();
    expect((changes(calls)[0].body as FormData).get("photo")).toBeInstanceOf(File);
  });

  it("is framed, then saved with OK", async () => {
    const { calls, user } = openCasePage(withPhoto, { "PUT /api/admin/cases/3/photo/crop": withPhoto });

    await user.click(await button("Cadrer la photo"));
    await user.click(await button("Pivoter ↻"));
    await user.click(await button("OK"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(changes(calls)[0].body).toMatchObject({ crop: { rotation: 90 } });
  });

  it("gets the notebook's frame, taken off while the page stays open", async () => {
    const { calls, user } = openCasePage(withPhoto, {
      "POST /api/admin/cases/3/photo": { ...withPhoto, photo: "/api/admin/photos/3?v=2" },
    });
    const api = fetch;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url === withPhoto.photo ? Promise.resolve(new Response("the photo")) : api(url, init),
    );
    const sent = () => changes(calls).map((c) => (c.body as FormData).get("photo"));
    const frame = async () => {
      await user.click(await button("Cadrer la photo"));
      return screen.getByRole<HTMLInputElement>("checkbox", { name: "Cadre du carnet" });
    };

    await user.click(await frame());
    // Looking at the drawings leaves it as it is.
    await user.click(await button("Un dessin"));
    await user.click(within(screen.getByRole("dialog", { name: "Le catalogue de dessins" })).getByRole("button", { name: "Annuler" }));
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Cadre du carnet" }).checked).toBe(true);
    await user.click(await button("OK"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(framedPicture).toHaveBeenCalledWith(withPhoto.photo, expect.objectContaining({ zoom: 1 }));
    expect(sent()).toHaveLength(1);

    const box = await frame();
    expect(box.checked).toBe(true);
    await user.click(box);
    await user.click(await button("OK"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sent()).toHaveLength(2);
    expect((await frame()).checked).toBe(false);
  });

  it("is taken away only once confirmed", async () => {
    const { calls, user } = openCasePage(withPhoto, { "DELETE /api/admin/cases/3/photo": planned });

    await user.click(await button("Cadrer la photo"));
    await user.click(await button("Retirer"));
    expect(changes(calls)).toEqual([]);
    await user.click(await button("Oui, retirer"));
    expect(await screen.findByText("Pas encore de photo")).toBeTruthy();
  });
});

describe("her mails", () => {
  it("go again only when there is something to send", async () => {
    openCasePage(planned);

    expect((await button("Renvoyer le rappel")).disabled).toBe(true);
    expect((await button("Renvoyer son souvenir")).disabled).toBe(true);
  });

  it("say why one did not go", async () => {
    const { user } = openCasePage(ready, { "POST /api/admin/cases/2/mail/reminder": () => refusal(409, "mail_address_missing") });

    await user.click(await button("Renvoyer le rappel"));
    expect(await screen.findByText("Écris d'abord son adresse mail, dans Réglages.")).toBeTruthy();
  });
});

describe("her reply", () => {
  it("shows her word", async () => {
    openCasePage({ ...opened, reply: { ...emptyReply, word: "Merci !" } });

    expect(await screen.findByText("Merci !")).toBeTruthy();
  });

  it("is her souvenir once she made it, which can be mailed again", async () => {
    const souvenir = { url: "/api/admin/souvenirs/1?v=1", at: emptyReply.at };
    const { user } = openCasePage(
      { ...opened, reply: { ...emptyReply, souvenir } },
      { "POST /api/admin/cases/1/mail/souvenir": undefined },
    );

    expect((await screen.findByAltText("Son souvenir")).getAttribute("src")).toBe(souvenir.url);
    await user.click(await button("Renvoyer son souvenir"));
    expect(await screen.findByText("Souvenir renvoyé.")).toBeTruthy();
  });
});

describe("emptying the case", () => {
  it("asks to type the word first", async () => {
    const { calls, user } = openCasePage(opened, { "DELETE /api/admin/cases/1": adminCase(1) });

    await user.click(await button("Vider la case"));
    const dialog = within(screen.getByRole("dialog"));
    const empty = dialog.getByRole<HTMLButtonElement>("button", { name: "Vider la case" });
    await user.type(dialog.getByRole("textbox"), "vide");
    expect(empty.disabled).toBe(true);
    expect(changes(calls)).toEqual([]);

    await user.type(dialog.getByRole("textbox"), "r");
    await user.click(empty);
    expect(await screen.findByText("Case vidée.")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Titre").value).toBe("");
  });
});

describe("the catalogue of drawings", () => {
  it("gives a case its picture in one click", async () => {
    const { calls, user } = openCasePage(planned, {
      "POST /api/admin/cases/3/photo": { ...planned, photo: "/api/admin/photos/3?v=1" },
    });
    // The drawing's own file, then the API again.
    const api = fetch;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url.includes(".svg") ? Promise.resolve(new Response("<svg/>")) : api(url, init),
    );

    await user.type(await screen.findByLabelText("Titre"), " !");
    await user.click(await button("Choisir une image"));
    await user.click(await button("Choisir un dessin"));
    const catalogue = within(screen.getByRole("dialog", { name: "Le catalogue de dessins" }));
    const shown = catalogue.getAllByRole("button").map((b) => b.querySelector("img")?.getAttribute("src"));
    expect(shown.filter((src) => src?.includes(".svg"))).toHaveLength(DRAWINGS.length);
    await user.click(catalogue.getByRole("button", { name: "Un bouquet" }));

    // Then to its frame, as a photo: the catalogue stayed until it was sent.
    expect(within(await screen.findByRole("dialog", { name: "Cadrer la photo" })).getByText("Dessin enregistré.")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Le catalogue de dessins" })).toBeNull();
    expect((changes(calls)[0].body as FormData).get("photo")).toBeInstanceOf(File);
    // What was being written is still there, to save.
    expect(screen.getByLabelText<HTMLInputElement>("Titre").value).toBe(`${planned.title} !`);
    expect((await button("Enregistrer")).disabled).toBe(false);
  });
});

describe("moving the gift, without a mouse", () => {
  it("saves what is being written, and follows it to its new case", async () => {
    const there = { ...planned, n: 8, title: "Un concert !" };
    const { calls, user } = openCasePage(planned, {
      "PUT /api/admin/cases/3": planned,
      "POST /api/admin/cases/3/swap": [{ ...planned, title: "" }, there],
      "GET /api/admin/cases/8": there,
      "GET /api/admin/cases": [planned, adminCase(8)],
    });

    await user.type(await screen.findByLabelText("Titre"), " !");
    await user.click(screen.getByRole("combobox", { name: "Vers la case…" }));
    await user.click(await screen.findByRole("option", { name: "8 · vide" }));
    await user.click(await button("Déplacer"));

    expect(await screen.findByText("Le cadeau est maintenant dans la case 8.")).toBeTruthy();
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>("Titre").value).toBe("Un concert !"));
    expect(changes(calls).map((c) => c.route)).toEqual(["PUT /api/admin/cases/3", "POST /api/admin/cases/3/swap"]);
    expect(changes(calls)[1].body).toEqual({ with: 8 });
  });

  it("waits for an activated case to be deactivated", async () => {
    openCasePage({ ...planned, active: true, status: "waiting" });

    expect(await screen.findByText(/désactive-la d'abord pour déplacer/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Déplacer" })).toBeNull();
  });
});

describe("intercaling a case", () => {
  const active = { ...planned, active: true, status: "waiting" as const };

  it("saves what is being written, moves the case on and leaves this one empty", async () => {
    const { calls, user } = openCasePage(active, {
      "GET /api/admin/cases": [opened, active, adminCase(4)],
      "PUT /api/admin/cases/3": active,
      "POST /api/admin/cases/3/insert": [opened, adminCase(3), { ...active, n: 4 }],
    });

    await user.type(await screen.findByLabelText("Titre"), " !");
    await user.click(await button("Intercaler une case"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("19 déc. · activée")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Intercaler" }));

    expect(await screen.findByText("Case 3 libérée : les suivantes ont avancé d'une case. Donne-lui une date.")).toBeTruthy();
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>("Titre").value).toBe(""));
    expect(changes(calls).map((c) => c.route)).toEqual(["PUT /api/admin/cases/3", "POST /api/admin/cases/3/insert"]);
  });

  it("says why it cannot, with no empty case after", async () => {
    openCasePage(planned, { "GET /api/admin/cases": [opened, ready, planned] });

    expect(await screen.findByText("Aucune case vide après celle-ci : rien ne peut avancer.")).toBeTruthy();
    expect((await button("Intercaler une case")).disabled).toBe(true);
  });
});

describe("removing an empty case", () => {
  const empty = adminCase(2, { date: "2026-12-05" });

  it("moves the next case back into it, and shows it", async () => {
    const { calls, user } = openCasePage(empty, {
      "GET /api/admin/cases": [opened, empty, planned],
      "POST /api/admin/cases/2/remove": [opened, { ...planned, n: 2 }, adminCase(3)],
    });

    expect(screen.queryByRole("button", { name: "Intercaler une case" })).toBeNull();
    await user.click(await button("Enlever la case"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("sa date disparaît : 5 déc.")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Enlever" }));

    expect(await screen.findByText("Case 2 enlevée : les suivantes ont reculé d'une case.")).toBeTruthy();
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>("Titre").value).toBe("Un concert"));
    expect(changes(calls).map((c) => c.route)).toEqual(["POST /api/admin/cases/2/remove"]);
  });

  it("waits while something is typed in it", async () => {
    const { user } = openCasePage(empty, { "GET /api/admin/cases": [opened, empty, planned] });

    await user.type(await screen.findByLabelText("Titre"), "Un bouquet");

    expect(await screen.findByText("Tu as commencé à écrire dans cette case : enregistre ou annule d'abord.")).toBeTruthy();
    expect((await button("Enlever la case")).disabled).toBe(true);
  });
});
