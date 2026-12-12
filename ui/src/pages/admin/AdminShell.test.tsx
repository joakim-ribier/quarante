import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adminCases, loggedIn } from "../../testing/data";
import { openApp } from "../../testing/openApp";
import { changes, refusal, serve } from "../../testing/server";

const pages = { ...loggedIn, "GET /api/admin/cases": adminCases };
const password = () => screen.findByLabelText("Mot de passe");
const cases = () => screen.findByRole("heading", { name: /^Les cases/ });

describe("the admin's door", () => {
  it("asks for the password, again when it is wrong", async () => {
    let isRight = false;
    const calls = serve({
      ...pages,
      "GET /api/admin/me": () => refusal(401, "login_required"),
      "POST /api/admin/login": () => (isRight ? undefined : refusal(401, "password_wrong")),
    });
    const user = openApp("/admin");

    await user.type(await password(), "guess{Enter}");
    expect(await screen.findByText("Mot de passe incorrect.")).toBeTruthy();

    isRight = true;
    await user.clear(await password());
    await user.type(await password(), "right{Enter}");
    expect(await cases()).toBeTruthy();
    expect(changes(calls).map((c) => c.body)).toEqual([{ password: "guess" }, { password: "right" }]);
  });

  it("is drawn as her notebook, the admin's own pages are not", async () => {
    let isIn = false;
    serve({
      ...pages,
      "GET /api/admin/me": () => (isIn ? loggedIn["GET /api/admin/me"] : refusal(401, "login_required")),
      "POST /api/admin/login": () => {
        isIn = true;
      },
    });
    const user = openApp("/admin");

    expect(await screen.findByRole("heading", { name: "40 quarANte" })).toBeTruthy();
    expect(screen.getByText("Ici, on prépare les surprises.")).toBeTruthy();
    expect(document.documentElement.dataset.style).toBe("drawn");
    // Free to press: an empty password is the field's to refuse.
    expect(screen.getByRole("button", { name: "Entrer" }).hasAttribute("disabled")).toBe(false);

    await user.type(await password(), "right{Enter}");
    await cases();
    expect(document.documentElement.dataset.style).toBeUndefined();
  });

  it("closes on the way out, even with the server down", async () => {
    serve(pages);
    const user = openApp("/admin");

    await cases();
    await user.click(screen.getByRole("button", { name: "Sortir" }));
    expect(await password()).toBeTruthy();
  });
});
