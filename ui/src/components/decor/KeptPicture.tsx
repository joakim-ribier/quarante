// A souvenir as she kept it: a picture with its own paper and frame, tilted,
// with no polaroid around it. In her pile of them (SouvenirsView) and on the
// table (Table).

import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { KeptSouvenir } from "../../api/types";
import { tilt } from "../../lib/look";
import "./decor.css";

interface Props {
  souvenir: KeptSouvenir;
  /** Picks the tilt. */
  seed: number;
  className?: string;
  style?: CSSProperties;
  /** Its thumbnail, where it shows small; else the picture whole. */
  isThumb?: boolean;
}

export function KeptPicture({ souvenir, seed, className, style, isThumb = false }: Props) {
  const { t } = useTranslation("visitor");
  return (
    <figure className={"memory kept " + (className ?? "")} style={{ ...style, "--r": `${tilt(seed) * 3}deg` } as CSSProperties}>
      <img src={isThumb ? souvenir.thumb : souvenir.url} alt={t("souvenirPile.picture", { n: souvenir.n })} draggable={false} />
    </figure>
  );
}
