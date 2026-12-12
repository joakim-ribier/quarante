// The browser loads no image in the tests: its loading is faked.

import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useArrivals } from "./useArrivals";

/** The photos in the order they were asked for. */
const asked: string[] = [];

vi.mock("../lib/image", () => ({
  loadImage: async (src: string) => {
    asked.push(src);
    return {};
  },
}));

describe("the photos' arrivals", () => {
  afterEach(() => vi.restoreAllMocks());

  // The browser fetches them in turn: in the page's order, from the sheet
  // outwards, they would come in that order on a slow network.
  it("asks for the photos in a shuffled order, not the page's", async () => {
    localStorage.clear();
    const page = ["/a.jpg", "/b.jpg", "/c.jpg", "/d.jpg"];
    let rank = 1;
    vi.spyOn(Math, "random").mockImplementation(() => (rank -= 0.01));

    renderHook(() => useArrivals(page, 10, [1]));

    await waitFor(() => expect(asked).toHaveLength(page.length));
    expect(asked).toEqual([...page].reverse());
  });
});
