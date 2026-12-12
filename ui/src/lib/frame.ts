// Framing a whole photo in a polaroid, without cutting the file: the
// admin's editor and the visitor's collage lay the photo out the same way.
// Sizes are in fractions of the frame, which is aspect wide and 1 high.

import type { CSSProperties } from "react";
import type { Crop } from "../api/types";

export interface Size {
  width: number;
  height: number;
}

export const CENTERED: Crop = { x: 0, y: 0, zoom: 1, rotation: 0 };
export const MAX_ZOOM = 5;

const isTurned = (crop: Crop) => crop.rotation % 180 !== 0;

/** The turned photo's box, as fractions of the frame's width and height:
 *  at zoom 1 it just covers the frame. */
function coverBox(crop: Crop, natural: Size, aspect: number): Size {
  const w = isTurned(crop) ? natural.height : natural.width;
  const h = isTurned(crop) ? natural.width : natural.height;
  const scale = Math.max(aspect / w, 1 / h) * crop.zoom;
  return { width: (w * scale) / aspect, height: h * scale };
}

const within = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v));

/** The crop, kept inside what keeps the frame covered: zoom from 1 to
 *  MAX_ZOOM, and no shift that would show the frame's background. */
export function clampCrop(crop: Crop, natural: Size, aspect: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const box = coverBox({ ...crop, zoom }, natural, aspect);
  return {
    ...crop,
    zoom,
    x: within(crop.x, ((box.width - 1) / 2) * 100),
    y: within(crop.y, ((box.height - 1) / 2) * 100),
  };
}

/** Where the photo lies in its frame, in fractions of the frame's width and
 *  height: its centre, and its size laid out unturned (then turned by
 *  rotation; for a quarter turn its sides are the box's, swapped). */
export interface PhotoLayout {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  rotation: number;
}

export function photoLayout(crop: Crop, natural: Size, aspect: number): PhotoLayout {
  const box = coverBox(crop, natural, aspect);
  return {
    centerX: 0.5 + crop.x / 100,
    centerY: 0.5 + crop.y / 100,
    width: isTurned(crop) ? box.height / aspect : box.width,
    height: isTurned(crop) ? box.width * aspect : box.height,
    rotation: crop.rotation,
  };
}

/** The style of the photo's <img> inside its frame. */
export function imageStyle(crop: Crop, natural: Size, aspect: number): CSSProperties {
  const l = photoLayout(crop, natural, aspect);
  return {
    position: "absolute",
    left: `${l.centerX * 100}%`,
    top: `${l.centerY * 100}%`,
    width: `${l.width * 100}%`,
    height: `${l.height * 100}%`,
    maxWidth: "none",
    transform: `translate(-50%, -50%) rotate(${l.rotation}deg)`,
  };
}
