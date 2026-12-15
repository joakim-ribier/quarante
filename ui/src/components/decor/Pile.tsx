// A pile of pictures: her memories' polaroids (MemoriesView), her souvenirs
// (SouvenirsView). A finger or the mouse throws the top one away, either side,
// to see the next, which comes forward meanwhile; a touch or the button does too.
// The first one is drawn in pencil, as the collage's are.

import { type CSSProperties, Fragment, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { loadImage } from "../../lib/image";
import { visitOrder, visitRanks } from "../../lib/shuffle";
import { hold, type Move, putBack, sideOf, speedOf, throwAway } from "../../lib/throwAway";
import "./decor.css";

/** How many polaroids show, the top one included. */
const DEPTH = 3;

/** How many more are loaded, for a quick finger. */
const AHEAD = 3;

/** A finger that moved less only touched, in px. */
const TOUCH_PX = 6;

/** How far the top one slides for the next to be all the way forward, in px. */
const FORWARD_PX = 160;

interface Props<T> {
  items: T[];
  /** One picture of the pile: seed picks its tilt; className and style place it. */
  render: (item: T, seed: number, className: string, style: CSSProperties) => ReactNode;
}

export function Pile<T extends { url: string }>({ items: given, render }: Props<T>) {
  const { t } = useTranslation("visitor");
  const photos = visitOrder(given, (p) => p.url, visitRanks);
  const photoAt = (n: number) => photos[n % photos.length];
  // Another one on top each time the pile is opened.
  const [first] = useState(() => Math.floor(Math.random() * photos.length));
  const [top, setTop] = useState(first);
  // Those on their way out, over the pile: the next can be thrown meanwhile.
  const [thrown, setThrown] = useState<number[]>([]);
  const pile = useRef<HTMLDivElement>(null);
  // The finger's moves since it pressed. Not a state: the polaroid follows them
  // without a render each time.
  const moves = useRef<Move[]>([]);

  const ahead = Array.from({ length: AHEAD }, (_, i) => photoAt(top + DEPTH + i).url).join("\n");
  useEffect(() => {
    for (const url of ahead.split("\n")) loadImage(url).catch(() => undefined); // broken: its frame stays empty
  }, [ahead]);

  const hasNext = photos.length > 1;
  const topOne = () => pile.current!.querySelector<HTMLElement>(".memory.top")!;
  const slid = () => (moves.current.length > 0 ? moves.current[moves.current.length - 1].x - moves.current[0].x : 0);
  const letGo = () => {
    moves.current = [];
    pile.current!.classList.remove("held");
    pile.current!.style.removeProperty("--forward");
  };

  const next = (side: -1 | 1, from = 0, speed = 0) => {
    const flight = throwAway(topOne(), from, side, speed);
    if (flight) {
      setThrown((all) => [...all, top]);
      const isOut = () => setThrown((all) => all.filter((n) => n !== top));
      flight.finished.then(isOut, () => undefined); // cancelled: the pile is closed
    }
    setTop(top + 1);
  };

  const press = (e: PointerEvent<HTMLElement>) => {
    if (!hasNext || e.button !== 0) return;
    moves.current = [{ x: e.clientX, at: e.timeStamp }];
    e.currentTarget.setPointerCapture(e.pointerId);
    pile.current!.classList.add("held");
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (moves.current.length === 0) return;
    moves.current.push({ x: e.clientX, at: e.timeStamp });
    hold(topOne(), slid());
    pile.current!.style.setProperty("--forward", String(Math.min(1, Math.abs(slid()) / FORWARD_PX)));
  };
  const release = (e: PointerEvent<HTMLElement>) => {
    if (moves.current.length === 0) return;
    const from = slid();
    const speed = speedOf(moves.current, e.timeStamp);
    const side = Math.abs(from) < TOUCH_PX ? 1 : sideOf(from, speed);
    letGo();
    if (side) next(side, from, speed);
    else putBack(topOne(), from);
  };
  // The page scrolls under the finger instead (touch-action: pan-y).
  const cancel = () => {
    if (moves.current.length === 0) return;
    const from = slid();
    letGo();
    putBack(topOne(), from);
  };

  // From 1, whichever is on top first.
  const count = `${((top - first) % photos.length) + 1} / ${photos.length}`;
  const shown = Array.from({ length: Math.min(DEPTH, photos.length) }, (_, i) => top + i);
  return (
    <div className="memory-pile-wrap">
      <div
        ref={pile}
        className={"memory-pile" + (top === first ? " starting" : "")}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={cancel}
      >
        {[...thrown, ...shown].map((n) => {
          const depth = n - top;
          const place = depth < 0 ? "thrown" : depth === 0 ? "top" : `under under-${depth}`;
          return <Fragment key={n}>{render(photoAt(n), n, place + (n === first ? " arriving" : ""), { zIndex: DEPTH - depth })}</Fragment>;
        })}
      </div>
      {/* The count is the button, for the keyboard: a hand goes to the pile. */}
      {hasNext && (
        <button type="button" className="pile-next" onClick={() => next(1)} aria-label={`${t("memoryPile.next")} (${count})`}>
          {count}
        </button>
      )}
    </div>
  );
}
