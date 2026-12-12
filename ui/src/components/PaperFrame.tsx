// The notebook's frame (lib/paperFrame) laid over a photo being framed, which
// still moves under it.

import { useEffect, useRef, type ReactNode } from "react";
import { FRAMED_HEIGHT, FRAMED_WIDTH, paintPaperFrame, PHOTO_PART } from "../lib/paperFrame";
import "./PaperFrame.css";

export function PaperFrame({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintPaperFrame(ctx);
  }, []);
  return (
    <div className="paper-frame">
      <div style={{ width: `${PHOTO_PART * 100}%` }}>{children}</div>
      <canvas ref={canvas} width={FRAMED_WIDTH} height={FRAMED_HEIGHT} aria-hidden="true" />
    </div>
  );
}
