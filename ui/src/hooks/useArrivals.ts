// The collage's photos come one by one, anywhere, each once it is loaded.
// Only when a new case can be opened (lib/newCase), and once in the visit;
// otherwise they are all there at once.

import { useEffect, useState } from "react";
import { loadImage } from "../lib/image";
import { hasNewCase, keepSeenCases } from "../lib/newCase";
import { visitOrder } from "../lib/shuffle";

/** This visit's photos already there. A reload starts a new visit. */
const arrived = new Set<string>();

interface Arrivals {
  /** Whether the photo shows. */
  isHere: (url: string) => boolean;
  /** Whether it came under her eyes, not before this page. */
  isNew: (url: string) => boolean;
}

/** Brings the photos here and there, at a hand's uneven pace: one every aboutMs on
 *  average. Only a loaded one is picked; a broken one never comes. */
export function useArrivals(urls: string[], aboutMs: number, openable: number[]): Arrivals {
  const [comesIn] = useState(() => hasNewCase(openable));
  const [before] = useState(() => new Set(arrived));
  const [, setCount] = useState(arrived.size);
  const list = comesIn ? urls.join("\n") : "";
  const cases = openable.join(",");

  useEffect(() => {
    if (list) keepSeenCases(cases.split(",").filter(Boolean).map(Number));
  }, [list, cases]);

  useEffect(() => {
    // Asked for in a random order: the browser fetches them in turn, and the
    // list goes from the sheet outwards, so without the cache they would come
    // in that order, the first loaded being the only ones to pick from.
    let waiting = visitOrder(
      list.split("\n").filter((url) => url && !arrived.has(url)),
      (url) => url,
      new Map(),
    );
    const loaded = new Set<string>();
    for (const url of waiting) {
      loadImage(url).then(
        () => loaded.add(url),
        () => (waiting = waiting.filter((other) => other !== url)),
      );
    }
    let timer: ReturnType<typeof setTimeout>;
    const bringNext = () => {
      const ready = waiting.filter((url) => loaded.has(url));
      if (ready.length > 0) {
        const next = ready[Math.floor(Math.random() * ready.length)];
        arrived.add(next);
        waiting = waiting.filter((url) => url !== next);
        setCount(arrived.size);
      }
      if (waiting.length > 0) timer = setTimeout(bringNext, aboutMs * (0.2 + 1.6 * Math.random()));
    };
    bringNext();
    return () => clearTimeout(timer);
  }, [list, aboutMs]);

  return { isHere: (url) => !comesIn || arrived.has(url), isNew: (url) => comesIn && !before.has(url) };
}
