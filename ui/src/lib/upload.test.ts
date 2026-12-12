import { describe, expect, it } from "vitest";
import { fileHash, uploadReport } from "./upload";

describe("uploadReport", () => {
  it.each([
    [{ added: 1, duplicates: 0, failed: [] }, "1 photo ajoutée."],
    [{ added: 3, duplicates: 2, failed: [] }, "3 photos ajoutées. 2 photos étaient déjà là, laissées de côté."],
    [
      { added: 0, duplicates: 1, failed: [{ name: "IMG_1.heic", reason: "illisible" }] },
      "1 photo était déjà là, laissée de côté. 1 photo n'a pas pu être envoyée : IMG_1.heic (illisible)",
    ],
    [{ added: 0, duplicates: 0, failed: [] }, "Aucune photo envoyée."],
  ])("sums up %o", (outcome, expected) => {
    expect(uploadReport(outcome)).toBe(expected);
  });
});

describe("fileHash", () => {
  it("gives the SHA-256 in hex", async () => {
    expect(await fileHash(new Blob(["abc"]))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
