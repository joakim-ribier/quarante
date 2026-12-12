// When and where a photo was taken, from its EXIF metadata: what phones
// and cameras write in a JPEG. Read on the original file, before shrinkPhoto
// re-encodes it (the canvas drops the metadata).

/** How far into the file the metadata is looked for: it sits at the start. */
const HEAD_BYTES = 256 * 1024;

const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_GPS_LAT_REF = 0x0001;
const TAG_GPS_LAT = 0x0002;
const TAG_GPS_LON_REF = 0x0003;
const TAG_GPS_LON = 0x0004;
const TAG_DATE_TIME = 0x0132;
const TAG_DATE_ORIGINAL = 0x9003;
const TAG_DATE_DIGITIZED = 0x9004;
const TYPE_ASCII = 2;
const TYPE_LONG = 4;
const TYPE_RATIONAL = 5;

/** Where a photo was taken, in degrees. */
export interface Position {
  lat: number;
  lon: number;
}

/** What a photo's metadata says: the day ("2019-07-14", or "") and the
 *  position (or null). */
export interface PhotoMeta {
  takenAt: string;
  position: Position | null;
}

const NOTHING: PhotoMeta = { takenAt: "", position: null };

/** When and where file was taken, as far as it says. */
export async function photoMeta(file: Blob): Promise<PhotoMeta> {
  try {
    return exifMeta(new DataView(await file.slice(0, HEAD_BYTES).arrayBuffer()));
  } catch {
    return NOTHING;
  }
}

/** The EXIF block of a JPEG: the day it was shot (else digitized, else
 *  last changed) and its GPS position. */
export function exifMeta(view: DataView): PhotoMeta {
  const tiff = exifStart(view);
  if (tiff < 0) return NOTHING;
  const little = view.getUint16(tiff) === 0x4949; // "II": Intel order
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);

  // An IFD's entries, tag → where its value is (or the value, for a LONG).
  const entries = (ifd: number) => {
    const found = new Map<number, { type: number; count: number; value: number }>();
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const at = ifd + 2 + i * 12;
      found.set(u16(at), { type: u16(at + 2), count: u32(at + 4), value: at + 8 });
    }
    return found;
  };
  type Entry = { type: number; count: number; value: number };
  const text = (e?: Entry) => {
    if (!e || e.type !== TYPE_ASCII || e.count < 10) return "";
    const at = e.count > 4 ? tiff + u32(e.value) : e.value;
    let s = "";
    for (let i = 0; i < 10; i++) s += String.fromCharCode(view.getUint8(at + i));
    return s;
  };

  // Degrees, minutes, seconds as three rationals; "S" or "W" turns it.
  const angle = (value?: Entry, ref?: Entry) => {
    if (value?.type !== TYPE_RATIONAL || value.count !== 3 || ref?.type !== TYPE_ASCII) return null;
    const at = tiff + u32(value.value);
    const [d, m, s] = [0, 1, 2].map((i) => u32(at + i * 8) / u32(at + i * 8 + 4));
    const deg = d + m / 60 + s / 3600;
    const side = String.fromCharCode(view.getUint8(ref.value));
    return Number.isFinite(deg) ? (side === "S" || side === "W" ? -deg : deg) : null;
  };
  const sub = (tag: number) => {
    const pointer = ifd0.get(tag);
    return pointer?.type === TYPE_LONG ? entries(tiff + u32(pointer.value)) : new Map<number, Entry>();
  };

  const ifd0 = entries(tiff + u32(tiff + 4));
  const exif = sub(TAG_EXIF_IFD);
  const gps = sub(TAG_GPS_IFD);

  const dates = [text(exif.get(TAG_DATE_ORIGINAL)), text(exif.get(TAG_DATE_DIGITIZED)), text(ifd0.get(TAG_DATE_TIME))];
  const takenAt = dates.map(asDay).find(Boolean) ?? "";
  const lat = angle(gps.get(TAG_GPS_LAT), gps.get(TAG_GPS_LAT_REF));
  const lon = angle(gps.get(TAG_GPS_LON), gps.get(TAG_GPS_LON_REF));
  // 0, 0 is what some apps write for "no position".
  const isKnown = lat !== null && lon !== null && (lat !== 0 || lon !== 0);
  return { takenAt, position: isKnown ? { lat, lon } : null };
}

/** Where the TIFF header of the EXIF block starts, or -1. */
function exifStart(view: DataView): number {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return -1;
  let at = 2;
  while (at + 4 <= view.byteLength && view.getUint8(at) === 0xff) {
    const marker = view.getUint8(at + 1);
    const size = view.getUint16(at + 2);
    // APP1 starting with "Exif\0\0".
    if (marker === 0xe1 && view.getUint32(at + 4) === 0x45786966 && view.getUint16(at + 8) === 0) return at + 10;
    if (marker === 0xda) return -1; // the image itself: no metadata past it
    at += 2 + size;
  }
  return -1;
}

/** "2019:07:14" → "2019-07-14"; "" for a blank or impossible day. */
function asDay(raw: string): string {
  const m = /^(\d{4}):(\d{2}):(\d{2})$/.exec(raw);
  if (!m) return "";
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  const isReal = y > 1900 && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
  return isReal ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
