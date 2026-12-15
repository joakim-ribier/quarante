// Her photos thrown on the table (usePileThrow): the pile bursts where it
// landed, over the calendar dimmed, each photo gliding on until it lies still.
// She takes one, pushes it, throws it; a click shows it big, whole.
// The cross or Escape: they fly back into their pile, and the calendar is back.

import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type Body, glide, isMoving, type Move, type Point, restOf, type Room, speedOf, spill } from "../../lib/table";
import { Cross } from "../icons";
import "./table.css";

/** How far a photo's middle keeps from the window's edges, in px: a little
 *  of it may hang over. */
const EDGE_PX = 60;

/** A step longer than this (a tab left meanwhile) counts as this, in ms. */
const MAX_STEP_MS = 32;

/** How much a throw turns a photo, by its sideways speed. */
const THROW_TURN = 0.08;

/** Moved less, and let go sooner, the hand only clicked: in px, in ms. */
const CLICK_PX = 6;
const CLICK_MS = 500;

interface Props<T> {
  items: T[];
  /** The pile's name, for the screen reader. */
  label: string;
  /** Where the pile landed, and how fast it went. */
  from: Point;
  speed: Point;
  /** The pile's button: where they fly back. */
  home: string;
  /** One photo; big: on its own, whole, in the middle. */
  render: (item: T, seed: number, isBig: boolean) => ReactNode;
  onClose: () => void;
}

const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const room = (): Room => ({ left: EDGE_PX, top: EDGE_PX, right: window.innerWidth - EDGE_PX, bottom: window.innerHeight - EDGE_PX });

export function Table<T>({ items, label, from, speed, home, render, onClose }: Props<T>) {
  const { t } = useTranslation("visitor");
  const photos = useRef<(HTMLDivElement | null)[]>([]);
  const bodies = useRef<Body[]>([]);
  // The one in hand: where the hand holds it, and its moves.
  const held = useRef<{ i: number; dx: number; dy: number; moves: Move[] } | null>(null);
  // The last one taken goes over the others.
  const topmost = useRef(items.length);
  const frame = useRef(0);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [big, setBig] = useState<number | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  const place = (i: number) => {
    const el = photos.current[i];
    const b = bodies.current[i];
    if (!el || !b) return;
    el.style.translate = `${b.x}px ${b.y}px`;
    el.style.rotate = `${b.r}deg`;
  };

  // The photos glide on, frame by frame, until all lie still.
  const run = () => {
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const tick = (now: number) => {
      const ms = Math.min(MAX_STEP_MS, now - last);
      last = now;
      let isAnyMoving = false;
      bodies.current.forEach((b, i) => {
        if (held.current?.i === i || !isMoving(b)) return;
        bodies.current[i] = glide(b, ms, room());
        place(i);
        isAnyMoving ||= isMoving(bodies.current[i]);
      });
      if (isAnyMoving) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  // Once, as the pile lands.
  useLayoutEffect(() => {
    const thrown = spill(items.length, from, speed, Math.random);
    bodies.current = isStill() ? thrown.map((b) => restOf(b, room())) : thrown;
    bodies.current.forEach((_, i) => place(i));
    if (!isStill()) run();
    closeBtn.current?.focus();
    document.documentElement.classList.add("table-open");
    return () => {
      cancelAnimationFrame(frame.current);
      document.documentElement.classList.remove("table-open");
    };
  }, []);

  // Back on the calendar, the keyboard goes on from the pile's button.
  const close = () => {
    document.querySelector<HTMLElement>(home)?.focus({ preventScroll: true });
    onClose();
  };

  const tidy = () => {
    if (isLeaving) return;
    setBig(null);
    cancelAnimationFrame(frame.current);
    const button = document.querySelector(home)?.getBoundingClientRect();
    if (isStill() || !button) return close();
    setIsLeaving(true);
    const to = `${button.x + button.width / 2}px ${button.y + button.height / 2}px`;
    const flights = photos.current.map((el, i) =>
      el?.animate([{}, { translate: to, rotate: `${bodies.current[i].r + 25}deg`, scale: 0.2, opacity: 0 }], {
        duration: 420,
        delay: Math.min(i * 4, 200),
        easing: "cubic-bezier(0.5, 0, 0.75, 0)",
        fill: "forwards",
      }),
    );
    void Promise.all(flights.map((f) => f?.finished)).then(close, close);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (big === null) tidy();
      else setBig(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const take = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isLeaving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.zIndex = String(++topmost.current);
    e.currentTarget.classList.add("held");
    const b = { ...bodies.current[i], vx: 0, vy: 0, vr: 0 };
    bodies.current[i] = b;
    held.current = { i, dx: e.clientX - b.x, dy: e.clientY - b.y, moves: [{ x: e.clientX, y: e.clientY, at: e.timeStamp }] };
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const hand = held.current;
    if (!hand) return;
    hand.moves.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
    bodies.current[hand.i] = { ...bodies.current[hand.i], x: e.clientX - hand.dx, y: e.clientY - hand.dy };
    place(hand.i);
  };
  const letGo = (e: PointerEvent<HTMLDivElement>) => {
    const hand = held.current;
    if (!hand) return;
    held.current = null;
    e.currentTarget.classList.remove("held");
    const [first, last] = [hand.moves[0], hand.moves[hand.moves.length - 1]];
    const isClick =
      e.type === "pointerup" && Math.hypot(last.x - first.x, last.y - first.y) < CLICK_PX && e.timeStamp - first.at < CLICK_MS;
    if (isClick) return setBig(hand.i);
    const thrown = speedOf(hand.moves, e.timeStamp);
    bodies.current[hand.i] = { ...bodies.current[hand.i], vx: thrown.x, vy: thrown.y, vr: thrown.x * THROW_TURN };
    if (!isStill()) run();
  };

  return (
    <div className={"table" + (isLeaving ? " leaving" : "")} role="dialog" aria-modal="true" aria-label={label}>
      <div className="table-backdrop" />
      <div className="table-photos">
        {items.map((item, i) => (
          <div
            key={i}
            ref={(el) => {
              photos.current[i] = el;
            }}
            className="table-photo"
            onPointerDown={take(i)}
            onPointerMove={drag}
            onPointerUp={letGo}
            onPointerCancel={letGo}
          >
            {render(item, i, false)}
          </div>
        ))}
      </div>
      <p className="table-hint">{t("table.hint")}</p>
      {big !== null && (
        <button type="button" className="table-big" onClick={() => setBig(null)} aria-label={t("table.putDown")}>
          {render(items[big], big, true)}
        </button>
      )}
      <button
        ref={closeBtn}
        type="button"
        className="round-btn sheet-close"
        onClick={tidy}
        aria-label={t("table.tidy")}
        title={t("table.tidy")}
      >
        <Cross />
      </button>
    </div>
  );
}
