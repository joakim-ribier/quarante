// "Mon souvenir" once made: the picture she kept, as it is (its day
// pencilled on it), to download again. It is fetched as the window opens: on a phone the
// share sheet then opens at once, while her touch still allows it.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Souvenir } from "../api/types";
import { useSouvenirPicture } from "../hooks/useSouvenirPicture";
import { shareCapture } from "../lib/capture";
import { Cross } from "./icons";
import { Modal } from "./Modal";
import "./CaptureComposer.css";
import "./SouvenirView.css";

interface Props {
  n: number;
  souvenir: Souvenir;
  onClose: () => void;
}

export function SouvenirView({ n, souvenir, onClose }: Props) {
  const { t } = useTranslation("visitor");
  const { picture, error } = useSouvenirPicture(souvenir.url);
  const [failed, setFailed] = useState(false);

  const download = () => {
    if (!picture) return;
    setFailed(false);
    shareCapture(picture, n).catch(() => setFailed(true));
  };

  return (
    <Modal label={t("souvenir.title")} onClose={onClose}>
      <div className="souvenir-view">
        <div className="composer-picture">
          <img src={souvenir.url} alt={t("souvenir.alt", { n })} draggable={false} />
          <button type="button" className="round-btn composer-close" onClick={onClose} aria-label={t("close", { ns: "common" })}>
            <Cross />
          </button>
        </div>
        {(error || failed) && <p className="msg error">{t("souvenir.downloadFailed")}</p>}
        <button type="button" className="big-btn" disabled={!picture} onClick={download}>
          {t("souvenir.download")}
        </button>
      </div>
    </Modal>
  );
}
