import { describe, expect, it } from "vitest";
import { CENTERED, clampCrop, imageStyle } from "./frame";

const landscape = { width: 400, height: 300 };

describe("imageStyle", () => {
  it("covers a square frame with a landscape photo, centred", () => {
    expect(imageStyle(CENTERED, landscape, 1)).toMatchObject({ left: "50%", top: "50%", height: "100%" });
    expect(parseFloat(String(imageStyle(CENTERED, landscape, 1).width))).toBeCloseTo(133.33, 1);
  });

  it("swaps the sides of a photo turned a quarter", () => {
    const style = imageStyle({ ...CENTERED, rotation: 90 }, landscape, 1);
    // Turned, the photo is 300 wide and 400 high: it covers the width, and
    // its unturned img is 133 % of the frame wide (its turned height).
    expect(parseFloat(String(style.width))).toBeCloseTo(133.33, 1);
    expect(style.height).toBe("100%");
    expect(style.transform).toContain("rotate(90deg)");
  });
});

describe("clampCrop", () => {
  it.each([
    ["zoom below 1", { ...CENTERED, zoom: 0.2 }, { zoom: 1 }],
    ["zoom past 5", { ...CENTERED, zoom: 8 }, { zoom: 5 }],
    // At zoom 1 the photo is 133 % wide: it may move 16.7 % each way.
    ["too far right", { ...CENTERED, x: 40 }, { x: 100 / 6 }],
    ["no room up or down", { ...CENTERED, y: -10 }, { y: 0 }],
  ])("%s", (_, crop, expected) => {
    const got = clampCrop(crop, landscape, 1);
    for (const [key, value] of Object.entries(expected)) {
      expect(got[key as keyof typeof got]).toBeCloseTo(value as number, 5);
    }
  });
});
