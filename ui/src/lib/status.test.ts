import { describe, expect, it } from "vitest";
import type { Status } from "../api/types";
import { isEmptyCase, statusLabel } from "./status";

describe("statusLabel", () => {
  it.each<[Status, string, string]>([
    ["todo", "", "Vide"],
    ["todo", "Fleurs", "Pas activée"],
    ["waiting", "Fleurs", "Activée, attend sa date"],
    ["late", "", "Date passée, vide"],
    ["late", "Fleurs", "Date passée, à activer"],
    ["ready", "Fleurs", "Prête, pas encore ouverte"],
    ["open", "Fleurs", "Ouverte"],
  ])("%s with title %j → %s", (status, title, expected) => {
    expect(statusLabel({ status, title })).toBe(expected);
  });

  it("is not empty with only a photo or a message", () => {
    expect(statusLabel({ status: "todo", photo: "/p.jpg" })).toBe("Pas activée");
    expect(isEmptyCase({ message: "Un mot" })).toBe(false);
    expect(isEmptyCase({ title: "", message: "  " })).toBe(true);
  });

  it("dates an opened case", () => {
    expect(statusLabel({ status: "open", title: "Fleurs", openedAt: "2027-01-16T15:04:00Z" })).toMatch(/^Ouverte le 16 janv\./);
  });
});
