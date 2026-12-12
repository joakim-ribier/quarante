// The catalogue of drawings (lib/giftDrawings), to give a case a picture without a
// photo of its own.

import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "../../components/Modal";
import { DRAWINGS, type DrawingId, drawingUrl } from "../../lib/giftDrawings";

interface Props {
  /** The one picked is being sent. */
  busy: boolean;
  onPick: (id: DrawingId) => void;
  onClose: () => void;
  /** How the sending goes, above the drawings. */
  children: ReactNode;
}

export function DrawingPicker({ busy, onPick, onClose, children }: Props) {
  const { t } = useTranslation("admin");
  const [picked, setPicked] = useState<DrawingId | null>(null);
  return (
    <Modal label={t("drawings.heading")} onClose={onClose}>
      <div className="drawings-head">
        <h2>{t("drawings.heading")}</h2>
        <button type="button" className="btn light small" onClick={onClose}>
          {t("shared.cancel")}
        </button>
      </div>
      <p className="help">{t("drawings.help")}</p>
      <div className="drawings-state" aria-live="polite">
        {children}
      </div>
      <ul className="drawings">
        {DRAWINGS.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={"memory-polaroid" + (id === picked ? " selected" : "")}
              disabled={busy}
              onClick={() => {
                setPicked(id);
                onPick(id);
              }}
            >
              <img src={drawingUrl(id)} alt="" />
              <span className="memory-words-band">{t(`drawings.names.${id}`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
