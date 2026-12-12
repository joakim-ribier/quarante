import { describe, expect, it } from "vitest";
import en from "./en.json";
import fr from "./fr.json";

/** Every key of words, nested ones as "a.b.c", sorted. */
function keysOf(words: object, prefix = ""): string[] {
  return Object.entries(words)
    .flatMap(([key, value]) => (typeof value === "object" && value !== null ? keysOf(value, `${prefix}${key}.`) : [`${prefix}${key}`]))
    .sort();
}

describe("translations", () => {
  it("have the same keys in French and English", () => {
    expect(keysOf(en)).toEqual(keysOf(fr));
  });
});
