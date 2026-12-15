import { describe, expect, it } from "vitest";
import { adminCase } from "../testing/data";
import { planRemove } from "./remove";

const gift = (n: number, given = {}) => adminCase(n, { title: `Cadeau ${n}`, ...given });

describe("removing a case", () => {
  it("moves the next cases back, up to the next empty one or the last case", () => {
    expect(planRemove([gift(1), adminCase(2), gift(3), gift(4), adminCase(5)], 2)).toEqual({ last: 4 });
    expect(planRemove([adminCase(1), gift(2), gift(3)], 1)).toEqual({ last: 3 });
  });

  it("is refused at a case with a gift, before an opened one, or with no gift right after", () => {
    const cases = [gift(1), adminCase(2), gift(3, { status: "open" }), adminCase(4), adminCase(5)];

    expect(planRemove(cases, 1)).toEqual({ blocked: "notEmpty" });
    expect(planRemove(cases, 2)).toEqual({ blocked: "opened", n: 3 });
    expect(planRemove(cases, 4)).toEqual({ blocked: "nothingAfter" });
    expect(planRemove(cases, 5)).toEqual({ blocked: "nothingAfter" });
  });
});
