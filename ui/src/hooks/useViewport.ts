// The window's size, kept up to date.

import { useEffect, useState } from "react";

export interface Viewport {
  width: number;
  height: number;
}

const current = (): Viewport => ({ width: window.innerWidth, height: window.innerHeight });

export function useViewport(): Viewport {
  const [size, setSize] = useState(current);

  useEffect(() => {
    const update = () => setSize(current());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return size;
}
