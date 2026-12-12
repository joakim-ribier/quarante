import { describe, expect, it } from "vitest";
import { differenceHash, distance, HASH_HEIGHT, HASH_WIDTH, pairByLikeness } from "./likeness";

/** A 9 by 8 grey copy from a brightness function. */
const grey = (f: (x: number, y: number) => number) =>
  Array.from({ length: HASH_WIDTH * HASH_HEIGHT }, (_, i) => f(i % HASH_WIDTH, Math.floor(i / HASH_WIDTH)));

describe("differenceHash", () => {
  it("sets a bit where the left pixel is brighter", () => {
    expect(differenceHash(grey((x) => 100 - x))).toBe((1n << 64n) - 1n);
    expect(differenceHash(grey((x) => x))).toBe(0n);
  });

  it("barely changes for a slightly different copy", () => {
    const photo = grey((x, y) => (x * 37 + y * 91) % 255);
    const copy = grey((x, y) => ((x * 37 + y * 91) % 255) * 0.9 + 3);
    expect(distance(differenceHash(photo), differenceHash(copy))).toBeLessThan(4);
  });
});

describe("pairByLikeness", () => {
  it("pairs each photo with its closest file, and leaves far ones", () => {
    const photos = [
      { key: "a", hash: 0b1111n },
      { key: "b", hash: 0b0000n },
      { key: "c", hash: (1n << 64n) - (1n << 40n) },
    ];
    const files = [
      { key: "near", hash: 0b1110n },
      { key: "same", hash: 0b1111n },
      { key: "far", hash: (1n << 40n) - 1n },
    ];
    expect(pairByLikeness(photos, files)).toEqual([
      { photo: "a", file: "same", distance: 0 },
      { photo: "b", file: "near", distance: 3 },
    ]);
  });

  it("gives one file to the same photo sent twice", () => {
    const photos = [
      { key: "reply", hash: 0b1011n },
      { key: "collage", hash: 0b1010n },
    ];
    expect(pairByLikeness(photos, [{ key: "original", hash: 0b1011n }]).map((p) => p.photo)).toEqual(["reply", "collage"]);
  });
});
