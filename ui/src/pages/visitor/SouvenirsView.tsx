// Her souvenirs over the calendar, as her memories (MemoriesView): the
// pictures "Mon souvenir" made, in a pile, each as it was kept.

import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { Pile } from "../../components/decor/Pile";
import { Sheet } from "../../components/Sheet";
import { usePageTitle } from "../../hooks/usePageTitle";
import { tilt } from "../../lib/look";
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
          render={(s, seed, className, style) => (
            <figure className={"memory kept " + className} style={{ ...style, "--r": `${tilt(seed) * 3}deg` } as CSSProperties}>
              <img src={s.url} alt={t("souvenirPile.picture", { n: s.n })} draggable={false} />
            </figure>
          )}
        />
      )}
    </Sheet>
  );
}
