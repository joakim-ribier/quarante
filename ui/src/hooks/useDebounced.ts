// A value that follows another once it stops changing: for work too heavy
// to redo at each keystroke.

import { useEffect, useState } from "react";

/** value, delayMs after its last change. */
export function useDebounced<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return settled;
}
