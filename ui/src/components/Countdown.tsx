// The time left until an instant as a stamp, ticking: every second in the
// last hour, every half minute before.

import { useNow } from "../hooks/useNow";
import { countdownStamp } from "../lib/format";

const HOUR = 3600_000;

/** The instant at, and now ticking: every second in its last hour. */
function useTicking(at: string): [number, number] {
  const target = Date.parse(at);
  return [target, useNow(target - Date.now() < HOUR ? 1000 : 30_000)];
}

/** A red ink stamp: "J-9", "H-5", then "12:34", beating in the last hour. */
export function CountdownStamp({ at }: { at: string }) {
  const [target, now] = useTicking(at);
  return <span className={"countdown-stamp" + (target - now < HOUR ? " soon" : "")}>{countdownStamp(target, now)}</span>;
}
