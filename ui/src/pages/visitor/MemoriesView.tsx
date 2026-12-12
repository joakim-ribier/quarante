// Her memories over the calendar, as a case opens (Sheet): the pile of polaroids,
// all of them, where the collage shows as many as fit, and none on a phone.

import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { MemoryPile } from "../../components/decor/MemoryPile";
import { Sheet } from "../../components/Sheet";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useVisitor } from "./VisitorShell";

export function MemoriesView() {
  const { t } = useTranslation("visitor");
  usePageTitle(t("memoryPile.label"));
  const { memories } = useVisitor().data;
  const navigate = useNavigate();
  if (memories.length === 0) return <Navigate to="/" replace />;

  return (
    <Sheet label={t("memoryPile.label")} opener=".memories-btn" isShown isFromCard={false} onClose={() => navigate("/")}>
      {() => <MemoryPile photos={memories} />}
    </Sheet>
  );
}
