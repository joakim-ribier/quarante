// A photo's own size, once loaded; null before, undefined if it cannot be. Sizes are remembered, so a
// photo seen before shows at once when a page comes back (no empty frame).

import { useEffect, useState } from "react";
import type { Size } from "../lib/frame";
import { loadImage } from "../lib/image";

const known = new Map<string, Size>();

export function useNaturalSize(src: string): Size | null | undefined {
  const [size, setSize] = useState<Size | null | undefined>(() => known.get(src) ?? null);

  useEffect(() => {
    const cached = known.get(src);
    if (cached) {
      setSize(cached);
      return;
    }
    let isCurrent = true;
    setSize(null);
    loadImage(src).then(
      (img) => {
        const loaded = { width: img.naturalWidth, height: img.naturalHeight };
        known.set(src, loaded);
        if (isCurrent) setSize(loaded);
      },
      () => isCurrent && setSize(undefined), // a broken photo leaves its frame empty
    );
    return () => {
      isCurrent = false;
    };
  }, [src]);

  return size;
}
