// The collage background: memories as polaroids piled over the whole
// window, behind the calendar's sheet. Each photo shows once: they settle
// closest to the sheet first, so with few photos the window's edges stay
// paper. The photos are shuffled on each visit: with more photos than
// places, each visit shows another pick. Within a visit (calendar, case,
// back) the background holds still. When a new case can be opened, the photos
// come one by one, each drawn in pencil (decor.css). On a computer only: on a
// phone the page fills the screen, and the photos are in their pile (MemoriesView).

import type { FramedPhoto } from "../../api/types";
import { useArrivals } from "../../hooks/useArrivals";
import { useViewport } from "../../hooks/useViewport";
import { visitOrder, visitRanks } from "../../lib/shuffle";
import { MemoryPolaroid } from "./MemoryPolaroid";
import "./decor.css";

/** Below this width there is no room around the page (see calendar.css). */
const COLLAGE_MIN_WIDTH = 700;

/** Half the calendar sheet's width (.page's max-width). */
const SHEET_HALF = 300;

/** The polaroid's width and the room it takes in the pile, in px: the
 *  slots are smaller than the polaroids, so they overlap a little. */
const PHOTO_WIDTH = 170;
const SLOT_WIDTH = 180;
const SLOT_HEIGHT = 200;

/** From one photo to the next as they come, on average. */
const ARRIVAL_MS = 120;

interface Slot {
  key: number;
  left: number;
  top: number;
  /** How far the slot lies from the sheet, sideways; the photos fill the
   *  nearest slots first. */
  distance: number;
}

/** The slots of a width x height window: a staggered grid, each slot
 *  nudged by its index so the pile looks dropped by hand. Slots mostly
 *  hidden by the sheet are left out. */
function slots(width: number, height: number): Slot[] {
  const center = width / 2;
  const cols = Math.ceil(width / SLOT_WIDTH) + 1;
  const rows = Math.ceil(height / SLOT_HEIGHT) + 1;
  const out: Slot[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const key = row * cols + col;
      const stagger = row % 2 === 0 ? 0 : SLOT_WIDTH / 2;
      const left = col * SLOT_WIDTH + stagger - 70 + ((key * 37) % 40);
      const top = row * SLOT_HEIGHT - 60 + ((key * 53) % 40);
      // A polaroid whose middle is under the sheet would hardly show.
      const distance = Math.abs(left + PHOTO_WIDTH / 2 - center) - SHEET_HALF;
      if (distance < 0) continue;
      out.push({ key, left, top, distance });
    }
  }
  // Nearest the sheet first; at equal distance, from the top down.
  return out.sort((a, b) => a.distance - b.distance || a.top - b.top);
}

interface Props {
  photos: FramedPhoto[];
  /** The cases she can open. */
  openable: number[];
}

export function Collage({ photos: given, openable }: Props) {
  const { width, height } = useViewport();
  const places = width < COLLAGE_MIN_WIDTH ? [] : slots(width, height).slice(0, given.length);
  const photos = visitOrder(given, (p) => p.url, visitRanks).slice(0, places.length);
  const { isHere, isNew } = useArrivals(
    photos.map((p) => p.url),
    ARRIVAL_MS,
    openable,
  );
  if (photos.length === 0) return null;

  return (
    <div className="collage" aria-hidden="true">
      {photos.map((photo, i) =>
        isHere(photo.url) ? (
          <MemoryPolaroid
            key={photo.url}
            photo={photo}
            seed={places[i].key}
            className={isNew(photo.url) ? "arriving" : ""}
            style={{ left: places[i].left, top: places[i].top }}
            isThumb
          />
        ) : null,
      )}
    </div>
  );
}
