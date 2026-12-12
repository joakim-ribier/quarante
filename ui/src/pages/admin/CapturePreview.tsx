// The picture "Capturer ce moment" gives for a case, composed by the admin
// as the visitor would, before she makes it.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CaseDetail, FramedPhoto, People } from "../../api/types";
import { CaptureComposer } from "../../components/CaptureComposer";

interface Props {
  detail: CaseDetail;
  people: People;
  memories: FramedPhoto[];
}

export function CapturePreview(props: Props) {
  const { t } = useTranslation("admin");
  const [isOpen, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="link-btn" onClick={() => setOpen(true)}>
        {t("preview.capture")}
      </button>
      {isOpen && <CaptureComposer {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
