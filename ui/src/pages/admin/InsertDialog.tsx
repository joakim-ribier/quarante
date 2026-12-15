// Asks before intercaling a case: each case that moves, from where to where,
// and the one left empty.

import { useTranslation } from "react-i18next";
import type { AdminCase } from "../../api/types";
import type { InsertPlan } from "../../lib/insert";
import { shortDate } from "../../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";

interface Props {
  n: number;
  /** The last case that moves (lib/insert). */
  last: number;
  cases: AdminCase[];
  onConfirm: () => void;
  onCancel: () => void;
}

export function InsertDialog({ n, last, cases, onConfirm, onCancel }: Props) {
  const { t } = useTranslation("admin");
  const moving = cases.filter((c) => c.n >= n && c.n <= last);
  return (
    <ConfirmDialog
      title={t("insert.confirmTitle", { n })}
      action={t("insert.confirmAction")}
      isDanger={false}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>{t("insert.confirmIntro")}</p>
      <ol className="insert-moves">
        {moving.map((c) => (
          <MoveRow key={c.n} c={c} to={c.n + 1} />
        ))}
        <SlotRow n={n} title={t("insert.freedTitle")} when={t("insert.freedWhen")} />
      </ol>
    </ConfirmDialog>
  );
}

/** A case that moves, from its number to the next or the one before. */
export function MoveRow({ c, to }: { c: AdminCase; to: number }) {
  const { t } = useTranslation("admin");
  return (
    <li>
      <span className="moves-n">
        <span className="seal">{c.n}</span>
        <span aria-hidden="true">→</span>
        <span className="seal">{to}</span>
      </span>
      <span className="moves-what">
        <span className="moves-title">{c.title || t("shared.untitled")}</span>
        <span className="moves-when">
          {[c.date ? shortDate(c.date) : t("shared.undated"), c.active && t("insert.active")].filter(Boolean).join(" · ")}
        </span>
      </span>
    </li>
  );
}

/** A case that does not move: the one freed, or the one taken out. */
export function SlotRow({ n, title, when }: { n: number; title: string; when: string }) {
  return (
    <li className="freed">
      <span className="moves-n">
        <span className="seal">{n}</span>
      </span>
      <span className="moves-what">
        <span className="moves-title">{title}</span>
        <span className="moves-when">{when}</span>
      </span>
    </li>
  );
}

/** Why a case cannot be intercaled at, in words; null when it can. */
export function useInsertBlock() {
  const { t } = useTranslation("admin");
  return (plan: InsertPlan): string | null => ("last" in plan ? null : t(`insert.${plan.blocked}`, "n" in plan ? { n: plan.n } : {}));
}
