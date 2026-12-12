// Framing a whole photo in its polaroid, live: drag it, zoom with the wheel
// or the slider, turn it a quarter, centre it again. FrameEditor's.

import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import type { Crop } from "../api/types";
import { clampCrop } from "../lib/frame";
import { PHOTO_ASPECT } from "../lib/look";
import { useNaturalSize } from "./useNaturalSize";

export interface Framing {
  crop: Crop;
  /** Sets the crop as it is (a saved one, or another photo's). */
  reset: (crop: Crop) => void;
  /** Changes the crop within what keeps the polaroid covered. */
  change: (crop: Crop) => void;
  /** Whether it differs from initial. */
  isChanged: boolean;
  /** What FramedPhoto needs to be dragged and zoomed. */
  frameProps: {
    ref: React.RefObject<HTMLDivElement | null>;
    className: string;
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
    onWheel: (e: WheelEvent<HTMLDivElement>) => void;
  };
  /** At this zoom the photo cannot move: it has the frame's proportions
   *  (a photo sent already cut to the frame). */
  isStuck: boolean;
}

/** The framing of the photo at url, starting from initial. */
export function useFraming(url: string, initial: Crop): Framing {
  const natural = useNaturalSize(url);
  const [crop, setCrop] = useState(initial);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const far = natural && clampCrop({ ...crop, x: 1000, y: 1000 }, natural, PHOTO_ASPECT);
  const change = (next: Crop) => setCrop(natural ? clampCrop(next, natural, PHOTO_ASPECT) : next);

  return {
    crop,
    reset: setCrop,
    change,
    isChanged: !sameCrop(crop, initial),
    isStuck: !!far && far.x < 0.5 && far.y < 0.5,
    frameProps: {
      ref: frame,
      className: "draggable",
      onPointerDown: (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY };
      },
      onPointerMove: (e) => {
        const box = frame.current?.getBoundingClientRect();
        if (!drag.current || !box) return;
        const dx = ((e.clientX - drag.current.x) / box.width) * 100;
        const dy = ((e.clientY - drag.current.y) / box.height) * 100;
        drag.current = { x: e.clientX, y: e.clientY };
        change({ ...crop, x: crop.x + dx, y: crop.y + dy });
      },
      onPointerUp: () => (drag.current = null),
      onWheel: (e) => change({ ...crop, zoom: crop.zoom * Math.exp(-e.deltaY / 500) }),
    },
  };
}

export function sameCrop(a: Crop, b: Crop): boolean {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom && a.rotation === b.rotation;
}
