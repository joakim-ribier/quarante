// The post-it that points to the cases waiting to be opened.

import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { CurvyArrow } from "../../components/icons";
import { readyLine } from "../../lib/format";

export function ReadyPostit({ ready, linkTo }: { ready: number[]; linkTo: (n: number) => string }) {
  const { t } = useTranslation("visitor");
  if (ready.length === 0) return null;
  return (
    <Link to={linkTo(ready[0])} className="postit ready-postit">
      <span className="tape" />
      <span className="words">
        <span className="big">{t("postit.waiting", { count: ready.length })}</span>
        <span className="small">{readyLine(ready)}</span>
      </span>
      <CurvyArrow />
    </Link>
  );
}
