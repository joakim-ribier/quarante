// "Mon souvenir": opens the window that composes the picture to keep, then
// shares or downloads it; once made, the window that shows it.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CaseDetail, FramedPhoto, People } from "../api/types";
import { CaptureComposer } from "./CaptureComposer";
import { SouvenirView } from "./SouvenirView";

interface Props {
  detail: CaseDetail;
  people: People;
  memories: FramedPhoto[];
  /** Takes the case once her photo of the moment is added from there. */
  onChange?: (detail: CaseDetail) => void;
}

export function CaptureButton(props: Props) {
  const { t } = useTranslation("visitor");
  const [isOpen, setOpen] = useState(false);
  const close = () => setOpen(false);
  const souvenir = props.detail.reply?.souvenir;

  return (
    <div className="capture">
      <button type="button" className="capture-btn" onClick={() => setOpen(true)}>
        {t("souvenir.button")}
      </button>
      {isOpen &&
        (souvenir ? (
          <SouvenirView n={props.detail.n} souvenir={souvenir} onClose={close} />
        ) : (
          <CaptureComposer {...props} onClose={close} />
        ))}
    </div>
  );
}
