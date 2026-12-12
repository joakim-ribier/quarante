import { describe, expect, it } from "vitest";
import { visitOrder } from "./shuffle";

const id = (s: string) => s;

describe("visitOrder", () => {
  it("orders by each item's rank", () => {
    const ranks = new Map([
      ["a", 0.9],
      ["b", 0.1],
      ["c", 0.5],
    ]);
    expect(visitOrder(["a", "b", "c"], id, ranks)).toEqual(["b", "c", "a"]);
  });

  it("keeps the order for the visit, and ranks new items once", () => {
    const ranks = new Map<string, number>();
    const draws = [0.7, 0.2, 0.4];
    const random = () => draws.shift()!;
    const first = visitOrder(["a", "b"], id, ranks, random);
    expect(first).toEqual(["b", "a"]);
    // Back on the page with one more photo: a and b stay, c takes 0.4.
    expect(visitOrder(["a", "b", "c"], id, ranks, random)).toEqual(["b", "c", "a"]);
    expect(draws).toEqual([]);
  });

  it("leaves the items it is given alone", () => {
    const items = ["a", "b"];
    visitOrder(
      items,
      id,
      new Map([
        ["a", 1],
        ["b", 0],
      ]),
    );
    expect(items).toEqual(["a", "b"]);
  });
});
