// Dragging a gift from a case onto another, in the grid as in the list: the two
// exchange what they hold.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AdminCase } from "../../api/types";
import { useDrag } from "../../hooks/useDrag";
import { isEmptyCase } from "../../lib/status";

/** How near the window's edge a drag scrolls the page, and how fast, in px. */
const EDGE = 70;
const STEP = 9;

/** An activated case keeps its gift: she may have been told of it already. */
const isFixed = (c: AdminCase) => c.active || c.status === "open";

export interface GiftDrag {
  /** The gift held, and what letting it go here does. */
  held: { c: AdminCase; x: number; y: number; hint: string } | null;
  /** What each case's link takes to be dragged and dropped on. */
  bind: (c: AdminCase) => object;
  /** How a case looks while a gift is held. */
  className: (c: AdminCase) => string;
}

export function useGiftDrag(cases: AdminCase[], onSwap: (from: AdminCase, to: AdminCase) => Promise<void>): GiftDrag {
  const { t } = useTranslation("admin");
  // The two being exchanged, until the server has answered.
  const [swapping, setSwapping] = useState<number[]>([]);
  const byNumber = (n: number | null) => cases.find((c) => c.n === n);
  const canSwap = (from: AdminCase, to: AdminCase) => from.n !== to.n && !isFixed(from) && !isFixed(to);
  const drag = useDrag<AdminCase>(
    async (from, n) => {
      const to = byNumber(n);
      if (!to || !canSwap(from, to)) return;
      setSwapping([from.n, to.n]);
      await onSwap(from, to);
      setSwapping([]);
    },
    { touch: "never" },
  );
  useEdgeScroll(drag.ghost?.y ?? null);

  const hintOf = (from: AdminCase) => {
    const to = byNumber(drag.over);
    if (isFixed(from)) return t("move.fixed", { n: from.n });
    if (!to || to.n === from.n) return t("move.pick");
    if (isFixed(to)) return t("move.fixed", { n: to.n });
    return t(isEmptyCase(to) ? "move.into" : "move.swapWith", { n: to.n });
  };

  return {
    held: drag.ghost && { c: drag.ghost.item, x: drag.ghost.x, y: drag.ghost.y, hint: hintOf(drag.ghost.item) },
    bind: (c) => ({
      "data-drop": c.n,
      draggable: false,
      "aria-busy": swapping.includes(c.n) || undefined,
      // The browser's own drag of a link or a picture.
      onDragStart: (e: React.DragEvent) => e.preventDefault(),
      onClick: (e: React.MouseEvent) => drag.wasDrag() && e.preventDefault(),
      ...(isEmptyCase(c) || swapping.length > 0 ? {} : drag.handle(c)),
    }),
    className: (c) => {
      const from = drag.ghost?.item;
      if (!from) return "";
      if (from.n === c.n) return " held";
      if (!canSwap(from, c)) return " fixed";
      return drag.over === c.n ? " drop-here" : "";
    },
  };
}

/** Scrolls the page while a drag rests near its top or bottom: the 40 cases
 *  do not fit in a window. */
function useEdgeScroll(y: number | null) {
  const dir = y === null ? 0 : y < EDGE ? -1 : y > window.innerHeight - EDGE ? 1 : 0;
  useEffect(() => {
    if (!dir) return;
    const timer = setInterval(() => window.scrollBy(0, dir * STEP), 16);
    return () => clearInterval(timer);
  }, [dir]);
}
