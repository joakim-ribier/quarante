// Dragging something onto a place (an element with data-drop, its number),
// mouse and finger alike: a photo onto a slot of her souvenir, a gift onto
// another case.

import { type PointerEvent, useRef, useState } from "react";

/** How far a press moves before it is a drag, in px. */
const DRAG_START = 6;

interface Options {
  /** What a finger drags: "upwards", in a strip it scrolls sideways; "never",
   *  in a page it scrolls. A mouse always drags. */
  touch: "upwards" | "never";
}

export interface Ghost<T> {
  item: T;
  x: number;
  y: number;
}

export function useDrag<T>(onDrop: (item: T, place: number) => void, { touch }: Options) {
  const start = useRef<{ item: T; x: number; y: number; isTouch: boolean } | null>(null);
  const dragged = useRef(false);
  const [ghost, setGhost] = useState<Ghost<T> | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const placeAt = (x: number, y: number) => {
    const el = document.elementsFromPoint(x, y).find((e) => e instanceof HTMLElement && e.dataset.drop !== undefined);
    return el instanceof HTMLElement ? Number(el.dataset.drop) : null;
  };
  const reset = () => {
    start.current = null;
    setGhost(null);
    setOver(null);
  };
  const press = (e: PointerEvent<HTMLElement>, item: T) => {
    dragged.current = false;
    const isTouch = e.pointerType === "touch";
    if (e.button !== 0 || (isTouch && touch === "never")) return;
    start.current = { item, x: e.clientX, y: e.clientY, isTouch };
    // Its moves keep coming here once out of the element. A finger panning
    // the strip still scrolls it (touch-action: pan-x), then cancels.
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s) return;
    if (!ghost) {
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      // A finger sliding sideways scrolls the strip; upwards, it drags.
      const isDrag = Math.hypot(dx, dy) > DRAG_START && (!s.isTouch || Math.abs(dy) > Math.abs(dx));
      if (!isDrag) return;
      dragged.current = true;
    }
    setGhost({ item: s.item, x: e.clientX, y: e.clientY });
    setOver(placeAt(e.clientX, e.clientY));
  };
  const release = (e: PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (s && ghost) {
      const place = placeAt(e.clientX, e.clientY);
      if (place !== null) onDrop(s.item, place);
    }
    reset();
  };

  return {
    ghost,
    /** The place under it. */
    over,
    isDragging: ghost !== null,
    /** What the element that drags item listens to. */
    handle: (item: T) => ({
      onPointerDown: (e: PointerEvent<HTMLElement>) => press(e, item),
      onPointerMove: move,
      onPointerUp: release,
      onPointerCancel: reset,
    }),
    /** Whether the press that ends in this click was a drag (then the
     *  click does nothing). Read once: a key's click comes with no press. */
    wasDrag: () => {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
  };
}
