// Intercaling a case: which gifts move one case on, or why none can. The
// server decides (gift.InsertCase); this says it before asking.

import type { AdminCase } from "../api/types";
import { isEmptyCase } from "./status";

export type InsertPlan =
  /** Cases n to last move one case on, whole, the last into the empty case last + 1. */
  | { last: number }
  /** Nothing to do: the case is empty already. */
  | { blocked: "empty" }
  /** She has opened case n: it does not move. */
  | { blocked: "opened"; n: number }
  /** No empty case after: nowhere for the gifts to go. */
  | { blocked: "noRoom" };

export function planInsert(cases: AdminCase[], n: number): InsertPlan {
  const byNumber = (k: number) => cases.find((c) => c.n === k);
  if (isEmptyCase(byNumber(n) ?? {})) return { blocked: "empty" };
  for (let k = n; ; k++) {
    const c = byNumber(k);
    if (!c) return { blocked: "noRoom" };
    if (isEmptyCase(c)) return { last: k - 1 };
    if (c.status === "open") return { blocked: "opened", n: k };
  }
}
