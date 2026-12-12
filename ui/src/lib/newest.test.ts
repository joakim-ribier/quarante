import { describe, expect, it } from "vitest";
import { newestFirst } from "./newest";

describe("newestFirst", () => {
  it("puts the most recent first and the undated last, as sent", () => {
    const sent = [
      { id: "a", takenAt: "" },
      { id: "b", takenAt: "2015-05-01" },
      { id: "c", takenAt: "2021-12-25" },
      { id: "d", takenAt: "" },
      { id: "e", takenAt: "2019-07-14" },
    ];
    expect(newestFirst(sent).map((p) => p.id)).toEqual(["c", "e", "b", "a", "d"]);
  });
});
