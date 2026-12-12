// The time now, updated every step: for countdowns.

import { useEffect, useState } from "react";

/** Date.now(), again every stepMs. */
export function useNow(stepMs = 30_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), stepMs);
    return () => clearInterval(id);
  }, [stepMs]);
  return now;
}
