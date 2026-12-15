// Removing an empty case: which gifts move one case back, or why none can.
// The server decides (gift.RemoveCase); this says it before asking.

import type { AdminCase } from "../api/types";
import { isEmptyCase } from "./status";

export type RemovePlan =
  /** Cases n + 1 to last move one case back, whole; last is left empty. */
  | { last: number }
  /** The case holds a gift: it is emptied first. */
  | { blocked: "notEmpty" }
  /** She has opened case n: it does not move. */
  | { blocked: "opened"; n: number }
  /** No gift right after it: nothing to move back. */
  | { blocked: "nothingAfter" };

export function planRemove(cases: AdminCase[], n: number): RemovePlan {
  const byNumber = (k: number) => cases.find((c) => c.n === k);
  const removed = byNumber(n);
  if (!removed || !isEmptyCase(removed)) return { blocked: "notEmpty" };
  for (let k = n + 1; ; k++) {
    const c = byNumber(k);
    if (!c || isEmptyCase(c)) return k - 1 === n ? { blocked: "nothingAfter" } : { last: k - 1 };
    if (c.status === "open") return { blocked: "opened", n: k };
  }
}
