// The case's photo, or a drawing in its place: sent whole, then framed in its polaroid in the same
// window as the collage's photos (FrameEditor); changed or taken away there.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi } from "../../api/admin";
import { download } from "../../api/http";
import type { AdminCase, Crop } from "../../api/types";
import { Flash } from "../../components/Flash";
import { FramedPhoto } from "../../components/FramedPhoto";
import { Modal } from "../../components/Modal";
import { PhotoFiles } from "../../components/PhotoFiles";
import { ProgressBar } from "../../components/ProgressBar";
import { CENTERED } from "../../lib/frame";
import { preparePhoto } from "../../lib/image";
import { drawingFile } from "../../lib/giftDrawings";
import type { CaseActions } from "./CaseEdit";
import { DrawingPicker } from "./DrawingPicker";
import { FrameEditor } from "../../components/FrameEditor";
import { sameCrop, useFraming } from "../../hooks/useFraming";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { framedPicture } from "../../lib/paperFrame";

/** The photo inside the notebook's frame, and how it is framed in it. The server
 *  has only the two drawn together: kept here, the frame can be taken off while
 *  the page stays open. */
interface UnderPaper {
  photo: Blob;
  crop: Crop;
}

/** The photo's longest side once sent: room to zoom in the polaroid. */
const PHOTO_SIDE = 1600;

export function PhotoCard({ c, actions }: { c: AdminCase; actions: CaseActions }) {
  const { t } = useTranslation("admin");
  const [isFraming, setFraming] = useState(false);
  const [isDrawing, setDrawing] = useState(false);
  const [isPaper, setPaper] = useState(false);
  const [underPaper, setUnderPaper] = useState<UnderPaper | null>(null);
  const underUrl = useObjectUrl(underPaper?.photo ?? null);
  // How far the photo being sent has gone, from 0 to 1.
  const [sent, setSent] = useState<number | null>(null);
  const send = async (picked: File | Promise<File>, done: string) => {
    setSent(0);
    const isSent = await actions.apply(
      async () => {
        // Only for its case: no original kept (gift.SetPhoto).
        const { photo, meta } = await preparePhoto(await picked, PHOTO_SIDE);
        return adminApi.uploadPhoto(c.n, { photo, meta }, setSent);
      },
      done,
      true,
    );
    setSent(null);
    return isSent;
  };
  const sending = sent !== null && <ProgressBar value={sent} label={t(isDrawing ? "drawings.sending" : "photo.sending")} />;
  // Sent from the window it was picked in, then shown in the framing one, under it.
  const sendPicked = async (picked: File | Promise<File>, done: string) => {
    if (!(await send(picked, done))) return;
    setUnderPaper(null);
    setDrawing(false);
  };
  const putPaper = async (photo: string, crop: Crop) => {
    const inside = underPaper?.photo ?? (await actions.read(() => download(photo)));
    if (inside && (await send(framedPicture(photo, crop), ""))) {
      setUnderPaper({ photo: inside, crop });
      setFraming(false);
    }
  };
  const takePaperOff = async ({ photo }: UnderPaper, crop: Crop) => {
    if (!(await send(new File([photo], "photo", { type: photo.type }), ""))) return;
    if (!sameCrop(crop, CENTERED)) await actions.apply(() => adminApi.setPhotoCrop(c.n, crop), "", true);
    setUnderPaper(null);
    setFraming(false);
  };
  const open = () => {
    setPaper(underPaper !== null);
    setFraming(true);
  };
  const photo = underUrl ?? c.photo ?? "";

  return (
    <section className="card">
      <h2>{t("photo.heading")}</h2>
      {c.photo ? (
        <>
          <button type="button" className="memory-polaroid case-photo" onClick={open} aria-label={t("shared.framePhoto")}>
            <FramedPhoto src={c.photo} crop={c.photoCrop ?? CENTERED} />
            <span className={"memory-words-band" + (c.title ? "" : " missing")}>{c.title || t("shared.untitledBand")}</span>
          </button>
          <p className="help">{t("photo.help")}</p>
        </>
      ) : (
        <div className="photo-box">
          {t("photo.none")}
          <button type="button" className="btn light" onClick={open}>
            {t("photo.open")}
          </button>
        </div>
      )}
      {isFraming && (
        <Modal label={t("shared.framePhoto")} onClose={() => setFraming(false)}>
          {!isDrawing && <Flash flash={actions.flash} />}
          {!isDrawing && sending}
          {/* A new photo starts its framing again. */}
          <PhotoFraming
            key={photo}
            c={c}
            photo={photo}
            crop={underPaper?.crop ?? c.photoCrop ?? CENTERED}
            hadPaper={underPaper !== null}
            paper={{ isOn: isPaper, onChange: setPaper }}
            actions={actions}
            more={
              <>
                <PhotoFiles
                  label={t(photo ? "photo.change" : "photo.choose")}
                  disabled={actions.busy}
                  onFiles={(files) => void sendPicked(files[0], t("photo.saved"))}
                />
                <button type="button" className="btn light" disabled={actions.busy} onClick={() => setDrawing(true)}>
                  {t(photo ? "drawings.change" : "drawings.choose")}
                </button>
              </>
            }
            onPaper={(crop) => void putPaper(photo, crop)}
            onPaperOff={(crop) => underPaper && void takePaperOff(underPaper, crop)}
            onClose={() => setFraming(false)}
          />
        </Modal>
      )}
      {/* Over the framing window, which keeps what is being set if none is picked. */}
      {isDrawing && (
        <DrawingPicker
          busy={actions.busy}
          onPick={(id) => void sendPicked(drawingFile(id), t("drawings.saved"))}
          onClose={() => setDrawing(false)}
        >
          {actions.flash && !actions.flash.ok && <Flash flash={actions.flash} />}
          {sending}
        </DrawingPicker>
      )}
    </section>
  );
}

interface FramingProps {
  c: AdminCase;
  photo: string;
  crop: Crop;
  hadPaper: boolean;
  paper: { isOn: boolean; onChange: (isOn: boolean) => void };
  actions: CaseActions;
  more: React.ReactNode;
  onPaper: (crop: Crop) => void;
  onPaperOff: (crop: Crop) => void;
  onClose: () => void;
}

function PhotoFraming({ c, photo, crop, hadPaper, paper, actions, more, onPaper, onPaperOff, onClose }: FramingProps) {
  const framing = useFraming(photo, crop);
  const save = async () => {
    if (paper.isOn && (!hadPaper || framing.isChanged)) return onPaper(framing.crop);
    if (!paper.isOn && hadPaper) return onPaperOff(framing.crop);
    const isDone = !framing.isChanged || (await actions.apply(() => adminApi.setPhotoCrop(c.n, framing.crop), "", true));
    if (isDone) onClose();
  };
  const remove = async () => {
    if (await actions.apply(() => adminApi.deletePhoto(c.n), "", true)) onClose();
  };

  return (
    <FrameEditor
      photo={photo}
      framing={framing}
      caption={c.title}
      busy={actions.busy}
      more={more}
      paper={paper}
      onSave={() => void save()}
      onDelete={() => void remove()}
      onClose={onClose}
    />
  );
}
