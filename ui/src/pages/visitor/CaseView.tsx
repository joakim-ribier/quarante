// A case, over the calendar (Sheet). A ready case first shows its
// sealed envelope: touching the seal records the opening on the server and
// plays the opening, the case rising in after it, while the grid behind
// turns its card into a polaroid. An open case flies straight out of its
// card. A locked case
// leads back to the calendar, without a word.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useParams } from "react-router";
import { type ApiError, toApiError } from "../../api/http";
import type { CaseDetail } from "../../api/types";
import { visitorApi } from "../../api/visitor";
import { CaseOpened } from "../../components/CaseOpened";
import { cardOf, Sheet } from "../../components/Sheet";
import { EnvelopeOpening } from "../../components/EnvelopeOpening";
import { Failure } from "../../components/Notice";
import { useVisitor } from "./VisitorShell";
import { usePageTitle } from "../../hooks/usePageTitle";

export function CaseView() {
  const { t } = useTranslation();
  const n = Number(useParams().n);
  usePageTitle(t("case", { n }));
  const { data, reload } = useVisitor();
  const navigate = useNavigate();
  const gridCase = data.cases.find((c) => c.n === n);
  const sealed = gridCase?.state === "ready";

  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [envelope, setEnvelope] = useState(sealed);

  const open = () =>
    visitorApi.open(n).then(
      (d) => {
        setDetail(d);
        // Opened now: the grid behind shows its polaroid, to fly back into.
        if (sealed) void reload();
      },
      (e) => setError(toApiError(e)),
    );

  useEffect(() => {
    if (!sealed) void open();
  }, [n]);

  if (error?.status === 404) return <Navigate to="/" replace />;

  const isShown = detail !== null && !envelope;
  return (
    <Sheet label={t("case", { n })} opener={cardOf(n)} isShown={isShown} isFromCard={!sealed} onClose={() => navigate("/")}>
      {(close) =>
        error ? (
          <Failure error={error} />
        ) : envelope ? (
          <EnvelopeOpening
            n={n}
            date={gridCase?.date ?? ""}
            initials={data.settings.initials}
            recipient={data.settings.recipient}
            title={detail?.title}
            onStart={open}
            onDone={() => setEnvelope(false)}
          />
        ) : (
          isShown && <CaseOpened detail={detail} people={data.settings} memories={data.memories} onBack={close} onChange={setDetail} />
        )
      }
    </Sheet>
  );
}
