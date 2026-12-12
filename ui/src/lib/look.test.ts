import { describe, expect, it } from "vitest";
import { CASE_COUNT } from "./app";
import { memoryCaption, standIn, tape, tilt } from "./look";

describe("look", () => {
  it("is the same for a case on every visit", () => {
    expect(tilt(7)).toBe(tilt(7));
    expect(tape(7)).toBe(tape(7));
  });

  it("writes a stand-in photo as a CSS gradient", () => {
    expect(standIn(4)).toBe("linear-gradient(150deg,#f2a65a,#d9645a 55%,#5b3a7a)");
  });

  it.each([
    [{ title: "Cassis", when: "été 2019" }, "Cassis · été 2019"],
    [{ title: "Cassis", when: "" }, "Cassis"],
    [{ title: "", when: "été 2019" }, "été 2019"],
    [{ title: "", when: "" }, ""],
  ])("writes a memory's caption %o", (p, expected) => {
    expect(memoryCaption(p)).toBe(expected);
  });

  it("keeps the last, wide case straight", () => {
    expect(tilt(CASE_COUNT)).toBe(0);
  });
});
