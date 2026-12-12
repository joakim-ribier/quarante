import { beforeEach, describe, expect, it } from "vitest";
import { hasNewCase, keepSeenCases } from "./newCase";

describe("a new case", () => {
  beforeEach(() => localStorage.clear());

  it("is there at the first visit, then only once another can be opened", () => {
    expect(hasNewCase([])).toBe(true);
    keepSeenCases([]);
    expect(hasNewCase([])).toBe(false);
    expect(hasNewCase([1])).toBe(true);
    keepSeenCases([1]);
    expect(hasNewCase([1])).toBe(false);
    expect(hasNewCase([1, 11])).toBe(true);
  });
});
