// A pile's button (MemoriesButton, SouvenirsButton) taken by the mouse and
// thrown onto the page: its photos then lie on the table (Table). A click
// still opens them one by one. With a mouse on a wide window only: a phone has
// no room around the page, and its finger scrolls.

import { type MouseEvent, type PointerEvent, useRef } from "react";
import { COLLAGE_MIN_WIDTH } from "../lib/look";
import { type Move, type Point, speedOf } from "../lib/table";

/** Dragged less, it was a click. */
const CLICK_PX = 6;

/** Dropped nearer its corner, it goes back: not thrown. */
const THROW_PX = 90;

export function usePileThrow(onThrow: (at: Point, speed: Point) => void) {
  const moves = useRef<Move[]>([]);
  // Dragged since pressed: the click that follows opens nothing.
  const wasDragged = useRef(false);

  const slid = () => {
    const [first, last] = [moves.current[0], moves.current[moves.current.length - 1]];
    return { x: last.x - first.x, y: last.y - first.y };
  };
  const letGo = (el: HTMLElement) => {
    moves.current = [];
    el.classList.remove("held");
    el.style.removeProperty("translate");
  };

  return {
    draggable: false,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      wasDragged.current = false;
      if (e.pointerType !== "mouse" || e.button !== 0 || window.innerWidth < COLLAGE_MIN_WIDTH) return;
      moves.current = [{ x: e.clientX, y: e.clientY, at: e.timeStamp }];
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (moves.current.length === 0) return;
      moves.current.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
      const { x, y } = slid();
      if (!wasDragged.current && Math.hypot(x, y) < CLICK_PX) return;
      wasDragged.current = true;
      e.currentTarget.classList.add("held");
      e.currentTarget.style.translate = `${x}px ${y}px`;
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (moves.current.length === 0) return;
      const { x, y } = slid();
      const speed = speedOf(moves.current, e.timeStamp);
      letGo(e.currentTarget);
      if (Math.hypot(x, y) >= THROW_PX) onThrow({ x: e.clientX, y: e.clientY }, speed);
    },
    onPointerCancel: (e: PointerEvent<HTMLElement>) => letGo(e.currentTarget),
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (wasDragged.current) e.preventDefault();
      wasDragged.current = false;
    },
  };
}
