import { describe, expect, it } from "vitest";
import { exifMeta } from "./exif";

/** An IFD entry: text, or three rationals (degrees, minutes, seconds). */
type Field = { tag: number; text: string } | { tag: number; dms: [number, number, number] };

/** A JPEG head holding an EXIF block: IFD0, then an Exif and a GPS IFD. */
function jpeg(ifd0: Field[], exif: Field[], gps: Field[] = [], little = true): DataView {
  const u16 = (v: number) => (little ? [v & 0xff, v >> 8] : [v >> 8, v & 0xff]);
  const u32 = (v: number) => (little ? [v, v >> 8, v >> 16, v >>> 24] : [v >>> 24, v >> 16, v >> 8, v]).map((b) => b & 0xff);

  // Layout: header (8), IFD0 (+2 pointers), Exif IFD, GPS IFD, then values.
  const size = (n: number) => 2 + n * 12 + 4;
  const exifAt = 8 + size(ifd0.length + 2);
  const gpsAt = exifAt + size(exif.length);
  let valueAt = gpsAt + size(gps.length);
  const values: number[] = [];

  const entry = (f: Field): number[] => {
    if ("text" in f) {
      const s = [...f.text].map((c) => c.charCodeAt(0)).concat(0);
      if (s.length <= 4) return [...u16(f.tag), ...u16(2), ...u32(s.length), ...s, ...Array(4 - s.length).fill(0)];
      const at = valueAt;
      valueAt += s.length;
      values.push(...s);
      return [...u16(f.tag), ...u16(2), ...u32(s.length), ...u32(at)];
    }
    const at = valueAt;
    // Seconds kept to 1/100.
    const parts = [f.dms[0], 1, f.dms[1], 1, Math.round(f.dms[2] * 100), 100].flatMap(u32);
    valueAt += parts.length;
    values.push(...parts);
    return [...u16(f.tag), ...u16(5), ...u32(3), ...u32(at)];
  };
  const pointer = (tag: number, at: number) => [...u16(tag), ...u16(4), ...u32(1), ...u32(at)];
  const ifd = (fields: Field[], extra: number[] = [], extraCount = 0) => [
    ...u16(fields.length + extraCount),
    ...fields.flatMap(entry),
    ...extra,
    ...u32(0),
  ];

  const tiff = [
    ...(little ? [0x49, 0x49] : [0x4d, 0x4d]),
    ...u16(42),
    ...u32(8),
    ...ifd(ifd0, [...pointer(0x8769, exifAt), ...pointer(0x8825, gpsAt)], 2),
    ...ifd(exif),
    ...ifd(gps),
  ];
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff, ...values];
  const bytes = [0xff, 0xd8, 0xff, 0xe1, (app1.length + 2) >> 8, (app1.length + 2) & 0xff, ...app1, 0xff, 0xda, 0, 2];
  return new DataView(new Uint8Array(bytes).buffer);
}

const shot = (text: string): Field => ({ tag: 0x9003, text });

describe("exifMeta: the day", () => {
  it.each([
    ["Intel order", true],
    ["Motorola order", false],
  ])("reads the day it was shot, %s", (_, little) => {
    const view = jpeg([{ tag: 0x0132, text: "2024:01:02 10:00:00" }], [shot("2019:07:14 18:22:05")], [], little);
    expect(exifMeta(view).takenAt).toBe("2019-07-14");
  });

  it("falls back on the day it was last changed", () => {
    expect(exifMeta(jpeg([{ tag: 0x0132, text: "2021:12:25 09:00:00" }], [])).takenAt).toBe("2021-12-25");
  });

  it.each([
    ["a blank date", "    :  :     :  :  "],
    ["an impossible day", "2019:02:30 10:00:00"],
  ])("gives nothing for %s", (_, text) => {
    expect(exifMeta(jpeg([], [shot(text)])).takenAt).toBe("");
  });

  it("gives nothing for a file that is not a JPEG", () => {
    expect(exifMeta(new DataView(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]).buffer))).toEqual({
      takenAt: "",
      position: null,
    });
  });
});

describe("exifMeta: the position", () => {
  const gps = (latRef: string, lat: [number, number, number], lonRef: string, lon: [number, number, number]): Field[] => [
    { tag: 1, text: latRef },
    { tag: 2, dms: lat },
    { tag: 3, text: lonRef },
    { tag: 4, dms: lon },
  ];

  it.each([
    ["north and east (Cassis)", gps("N", [43, 12, 50.56], "E", [5, 32, 14.28]), 43.21404, 5.5373],
    ["south and east (le Maïdo)", gps("S", [21, 4, 18.12], "E", [55, 22, 59.88]), -21.0717, 55.3833],
    ["north and west (New York)", gps("N", [40, 42, 46], "W", [74, 0, 22]), 40.71278, -74.00611],
  ])("reads %s", (_, fields, lat, lon) => {
    const { position } = exifMeta(jpeg([], [], fields));
    expect(position?.lat).toBeCloseTo(lat, 4);
    expect(position?.lon).toBeCloseTo(lon, 4);
  });

  it.each([
    ["no GPS block", []],
    ["a zero position", gps("N", [0, 0, 0], "E", [0, 0, 0])],
    ["a latitude alone", gps("N", [43, 12, 50], "E", [5, 32, 14]).slice(0, 2)],
  ])("gives none for %s", (_, fields) => {
    expect(exifMeta(jpeg([], [], fields)).position).toBeNull();
  });
});
