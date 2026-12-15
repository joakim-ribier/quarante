import { describe, expect, it } from "vitest";
import { adminCase } from "../testing/data";
import { planInsert } from "./insert";

const gift = (n: number, given = {}) => adminCase(n, { title: `Cadeau ${n}`, ...given });

describe("intercaling a case", () => {
  it("moves the cases up to the next empty one", () => {
    const cases = [gift(1), gift(2), gift(3), adminCase(4), gift(5)];

    expect(planInsert(cases, 2)).toEqual({ last: 3 });
    expect(planInsert(cases, 3)).toEqual({ last: 3 });
  });

  it("counts an undated or activated case as one to move", () => {
    const cases = [gift(1, { active: true, status: "ready", date: "2026-12-10" }), gift(2), adminCase(3, { date: "2026-12-19" })];

    expect(planInsert(cases, 1)).toEqual({ last: 2 });
  });

  it("is refused at an empty case, before an opened one, or with no empty case after", () => {
    const cases = [gift(1), gift(2, { status: "open" }), adminCase(3), gift(4), gift(5)];

    expect(planInsert(cases, 3)).toEqual({ blocked: "empty" });
    expect(planInsert(cases, 1)).toEqual({ blocked: "opened", n: 2 });
    expect(planInsert(cases, 4)).toEqual({ blocked: "noRoom" });
  });
});
