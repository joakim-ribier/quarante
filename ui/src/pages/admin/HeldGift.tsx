// The gift being dragged to another case (useGiftDrag), and what letting it go
// does.

import { DragGhost } from "../../components/DragGhost";
import { FramedPhoto } from "../../components/FramedPhoto";
import { CENTERED } from "../../lib/frame";
import type { GiftDrag } from "./useGiftDrag";

/** Off the pointer, in px: the case under it stays in sight. */
const BESIDE = { x: 58, y: 64 };

export function HeldGift({ held }: { held: GiftDrag["held"] }) {
  if (!held) return null;
  const { c, x, y, hint } = held;
  return (
    <DragGhost x={x + BESIDE.x} y={y + BESIDE.y}>
      {c.photo && <FramedPhoto src={c.photo} crop={c.photoCrop ?? CENTERED} />}
      <span className="held-title">{c.title || c.n}</span>
      <span className="held-hint">{hint}</span>
    </DragGhost>
  );
}
