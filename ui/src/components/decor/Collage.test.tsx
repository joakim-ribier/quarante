// The browser loads no image in the tests: its loading is faked.

import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calendarData } from "../../testing/data";
import { Collage } from "./Collage";

vi.mock("../../lib/image", async (original) => ({
  ...(await original<typeof import("../../lib/image")>()),
  loadImage: async () => ({ naturalWidth: 400, naturalHeight: 300 }),
}));

const photos = calendarData.memories;

describe("the collage", () => {
  beforeEach(() => localStorage.clear());

  it("is drawn photo by photo for a new case, and simply there afterwards", async () => {
    const shown = () => document.querySelectorAll(".memory").length;
    const drawn = () => document.querySelectorAll(".memory.arriving").length;

    const first = render(<Collage photos={photos} openable={[1]} />);
    expect(shown()).toBe(0);
    await waitFor(() => expect(drawn()).toBe(photos.length));
    first.unmount();

    render(<Collage photos={photos} openable={[1]} />);
    expect(shown()).toBe(photos.length);
    expect(drawn()).toBe(0);
  });

  it("shows the photos' thumbnails, not the photos whole", async () => {
    render(<Collage photos={photos} openable={[]} />);
    await waitFor(() => expect(document.querySelectorAll(".memory img").length).toBe(photos.length));
    const shown = [...document.querySelectorAll<HTMLImageElement>(".memory img")].map((img) => img.getAttribute("src"));
    expect(shown.sort()).toEqual(photos.map((p) => p.thumb).sort());
  });
});
