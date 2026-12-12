import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adminCases, loggedIn } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, serve } from "../../testing/server";

const pages = { ...loggedIn, "GET /api/admin/cases": adminCases };

describe("her secret link", () => {
  it("is copied in one click", async () => {
    serve(pages);
    const user = openApp("/admin");

    await user.click(await screen.findByRole("button", { name: "Copier le lien" }));
    expect(await screen.findByRole("button", { name: "Copié !" })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe("https://example.org/?k=secret");
  });

  it("changes only once confirmed: the old one stops working", async () => {
    const calls = serve({ ...pages, "POST /api/admin/link": { url: "https://example.org/?k=fresh" } });
    const user = openApp("/admin");

    await user.click(await screen.findByRole("button", { name: "Changer le lien" }));
    await user.click(screen.getByRole("button", { name: "Garder" }));
    expect(changes(calls)).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Changer le lien" }));
    await user.click(screen.getByRole("button", { name: "Oui, changer le lien" }));
    await screen.findByText("Nouveau lien prêt : copie-le et renvoie-le-lui.");
    expect(screen.getByRole("link", { name: "Voir le calendrier" }).getAttribute("href")).toBe("https://example.org/?k=fresh");
  });
});
