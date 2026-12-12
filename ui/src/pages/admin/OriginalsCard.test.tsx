// Finding the same file again; photos only alike are compared on a canvas
// (lib/likeness), which these tests have not.

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LibraryPhoto } from "../../api/types";
import { fileHash } from "../../lib/upload";
import { calendarData, loggedIn, mailSettings } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, serve } from "../../testing/server";

const pages = { ...loggedIn, "GET /api/admin/settings": calendarData.settings, "GET /api/admin/mail": mailSettings };
const picked = new File(["whole photo"], "whole.jpg", { type: "image/jpeg" });

describe("the originals", () => {
  it("are found among the files picked, and sent once agreed", async () => {
    const photo: LibraryPhoto = {
      id: "a",
      url: "/api/admin/memories/a",
      uses: [{ kind: "memory" }],
      source: await fileHash(picked),
      hasOriginal: false,
    };
    let library = [photo];
    const calls = serve({
      ...pages,
      "GET /api/admin/library": () => library,
      "POST /api/admin/library/a/original": undefined,
    });
    const user = openApp("/admin/reglages/originaux");

    await user.upload(await screen.findByLabelText("Retrouver les originaux"), picked);
    expect(await screen.findByText("whole.jpg · le même fichier")).toBeTruthy();
    expect(changes(calls)).toEqual([]);

    library = [{ ...photo, hasOriginal: true }];
    await user.click(screen.getByRole("button", { name: "Associer (1)" }));
    expect(await screen.findByText("1 original associé.")).toBeTruthy();
    expect((changes(calls)[0].body as FormData).get("original")).toBeInstanceOf(File);
    expect(screen.queryByLabelText("Retrouver les originaux")).toBeNull();
  });

  it("are downloaded all at once", async () => {
    serve({ ...pages, "GET /api/admin/library": [] });
    openApp("/admin/reglages/originaux");

    const zip = await screen.findByRole("link", { name: "Télécharger tout (zip)" });
    expect(zip.getAttribute("href")).toBe("/api/admin/originals.zip");
  });
});
