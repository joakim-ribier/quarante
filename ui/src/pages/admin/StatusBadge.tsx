import type { AdminCase } from "../../api/types";
import { statusLabel } from "../../lib/status";

export function StatusBadge({ c }: { c: AdminCase }) {
  return <span className={"badge " + c.status}>{statusLabel(c)}</span>;
}
