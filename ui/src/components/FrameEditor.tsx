// A photo framed in its polaroid, in a window: the polaroid beside the
// framing tools (useFraming), "Retirer" asked once more, "Annuler" / "OK".
// Every photo that can be framed shares it: the collage's (MemoryEditor),
// the gift's (PhotoCard), and hers of the moment (MomentEditor); each adds
// what is its own around the tools.

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Framing } from "../hooks/useFraming";
import { CENTERED, MAX_ZOOM } from "../lib/frame";
import { FramedPhoto } from "./FramedPhoto";
import { PaperFrame } from "./PaperFrame";
import "./FrameEditor.css";

interface Props {
  /** Empty while none is picked yet. */
  photo: string;
  framing: Framing;
  /** Written under the photo, as the visitor sees it. */
  caption: string;
  busy: boolean;
  /** Over the framing tools: the way to the other photos. */
  nav?: ReactNode;
  /** Under them: the words to write. */
  children?: ReactNode;
  /** Beside "Retirer": another photo in its place. */
  more?: ReactNode;
  /** The notebook's frame around the photo: whether it is on, and its box to tick. */
  paper?: { isOn: boolean; onChange: (isOn: boolean) => void };
  onSave: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function FrameEditor({ photo, framing, caption, busy, nav, children, more, paper, onSave, onDelete, onClose }: Props) {
  const { t } = useTranslation();
  // "Retirer" asks once more before the photo is gone for good.
  const [isRemoving, setRemoving] = useState(false);

  const framed = <FramedPhoto src={photo} crop={framing.crop} {...framing.frameProps} />;

  return (
    <div className="frame-editor">
      <figure className="frame-polaroid">
        {paper?.isOn ? <PaperFrame>{framed}</PaperFrame> : framed}
        {caption && <figcaption>{caption}</figcaption>}
      </figure>
      <div className="tools">
        {nav}
        <FramingTools framing={framing} isEmpty={!photo} />
        {children}
        {/* What puts another photo in its place, apart from what ends the framing. */}
        {more && <div className="framing-btns">{more}</div>}
        {paper && (
          <label className="frame-paper">
            <input type="checkbox" checked={paper.isOn} onChange={(e) => paper.onChange(e.target.checked)} />
            {t("frameEditor.paper")}
          </label>
        )}
        <div className="frame-actions">
          <div className="btns">
            {isRemoving ? (
              <>
                <button type="button" className="btn danger" disabled={busy} onClick={onDelete}>
                  {t("frameEditor.confirmRemove")}
                </button>
                <button type="button" className="btn light" onClick={() => setRemoving(false)}>
                  {t("frameEditor.keep")}
                </button>
              </>
            ) : (
              <button type="button" className="btn danger" disabled={busy || !photo} onClick={() => setRemoving(true)}>
                {t("frameEditor.remove")}
              </button>
            )}
          </div>
          <div className="btns">
            <button type="button" className="btn light" onClick={onClose}>
              {t("frameEditor.cancel")}
            </button>
            <button type="button" className="btn" disabled={busy || !photo} onClick={onSave}>
              {t("frameEditor.ok")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** How to frame, the zoom slider, and "Pivoter" / "Recentrer". */
function FramingTools({ framing, isEmpty }: { framing: Framing; isEmpty: boolean }) {
  const { t } = useTranslation();
  const { crop, change, reset, isStuck } = framing;
  return (
    <>
      {!isEmpty && <p className="frame-help">{t(isStuck ? "frameEditor.stuck" : "frameEditor.help")}</p>}
      <label className="frame-zoom">
        <span>{t("frameEditor.zoom")}</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          disabled={isEmpty}
          value={crop.zoom}
          onChange={(e) => change({ ...crop, zoom: Number(e.target.value) })}
        />
      </label>
      <div className="framing-btns">
        <button
          type="button"
          className="btn light"
          disabled={isEmpty}
          onClick={() => change({ ...crop, rotation: (crop.rotation + 90) % 360 })}
        >
          {t("frameEditor.rotate")}
        </button>
        <button type="button" className="btn light" disabled={isEmpty} onClick={() => reset(CENTERED)}>
          {t("frameEditor.recenter")}
        </button>
      </div>
    </>
  );
}
