import { describe, expect, it } from "vitest";
import { sideOf, speedOf } from "./throwAway";

describe("a polaroid thrown off the pile", () => {
  it("goes when it slid far enough or fast enough, else comes back", () => {
    expect(sideOf(-90, 0)).toBe(-1);
    expect(sideOf(90, 0)).toBe(1);
    expect(sideOf(30, 0.1)).toBeNull();
    expect(sideOf(30, 0.6)).toBe(1);
    // Far to the right, but flicked back to the left: the last move decides.
    expect(sideOf(90, -0.6)).toBe(-1);
  });

  it("has the speed of the finger's last moves only", () => {
    const slowThenFast = [
      { x: 0, at: 0 },
      { x: 5, at: 500 },
      { x: 10, at: 940 },
      { x: 40, at: 1000 },
    ];
    expect(speedOf(slowThenFast, 1000)).toBe(0.5);
    // Held still before letting go: no speed left.
    expect(speedOf(slowThenFast, 1300)).toBe(0);
  });
});
