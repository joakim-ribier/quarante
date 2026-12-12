// What is being dragged (useDrag), under the pointer, as a small polaroid.

import type { ReactNode } from "react";
import "./DragGhost.css";

export function DragGhost({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div className="drag-ghost" style={{ left: x, top: y }} aria-hidden="true">
      {children}
    </div>
  );
}
