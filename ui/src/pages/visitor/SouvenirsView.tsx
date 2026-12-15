// Her souvenirs over the calendar, as her memories (MemoriesView): the
// pictures "Mon souvenir" made, in a pile, each as it was kept.

import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { KeptPicture } from "../../components/decor/KeptPicture";
import { Pile } from "../../components/decor/Pile";
import { Sheet } from "../../components/Sheet";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useVisitor } from "./VisitorShell";

export function SouvenirsView() {
  const { t } = useTranslation("visitor");
  usePageTitle(t("souvenirPile.label"));
  const { souvenirs } = useVisitor().data;
  const navigate = useNavigate();
  if (souvenirs.length === 0) return <Navigate to="/" replace />;

  return (
    <Sheet label={t("souvenirPile.label")} opener=".souvenirs-btn" isShown isFromCard={false} onClose={() => navigate("/")}>
      {() => (
        <Pile
          items={souvenirs}
          render={(s, seed, className, style) => <KeptPicture souvenir={s} seed={seed} className={className} style={style} />}
        />
      )}
    </Sheet>
  );
}
