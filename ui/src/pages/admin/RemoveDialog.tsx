// Asks before removing an empty case: the case taken out, each case that
// moves back, and the one left empty at the end.

import { useTranslation } from "react-i18next";
import type { AdminCase } from "../../api/types";
import { shortDate } from "../../lib/format";
import type { RemovePlan } from "../../lib/remove";
import { ConfirmDialog } from "./ConfirmDialog";
import { MoveRow, SlotRow } from "./InsertDialog";

interface Props {
  n: number;
  /** The last case that moves back (lib/remove). */
  last: number;
  cases: AdminCase[];
  onConfirm: () => void;
  onCancel: () => void;
}

export function RemoveDialog({ n, last, cases, onConfirm, onCancel }: Props) {
  const { t } = useTranslation("admin");
  const removed = cases.find((c) => c.n === n);
  const moving = cases.filter((c) => c.n > n && c.n <= last);
  return (
    <ConfirmDialog
      title={t("remove.confirmTitle", { n })}
      action={t("remove.confirmAction")}
      isDanger={false}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>{t("remove.confirmIntro")}</p>
      <ol className="insert-moves">
        <SlotRow
          n={n}
          title={t("remove.removedTitle")}
          when={removed?.date ? t("remove.removedWhen", { date: shortDate(removed.date) }) : t("shared.undated")}
        />
        {moving.map((c) => (
          <MoveRow key={c.n} c={c} to={c.n - 1} />
        ))}
        <SlotRow n={last} title={t("remove.freedTitle")} when={t("remove.freedWhen")} />
      </ol>
    </ConfirmDialog>
  );
}

/** Why a case cannot be removed, in words; null when it can. */
export function useRemoveBlock() {
  const { t } = useTranslation("admin");
  return (plan: RemovePlan): string | null => ("last" in plan ? null : t(`remove.${plan.blocked}`, "n" in plan ? { n: plan.n } : {}));
}
