// One of her photos of the moment, framed in its polaroid in FrameEditor,
// as the admin frames hers: from her reply or from her souvenir.

import { useTranslation } from "react-i18next";
import type { ReplyPhoto } from "../api/types";
import { useFraming } from "../hooks/useFraming";
import type { ReplyActions } from "../hooks/useReply";
import { Flash } from "./Flash";
import { FrameEditor } from "./FrameEditor";
import { Modal } from "./Modal";

interface Props {
  photo: ReplyPhoto;
  reply: ReplyActions;
  onClose: () => void;
}

export function MomentEditor({ photo, reply, onClose }: Props) {
  const { t } = useTranslation("visitor");
  const framing = useFraming(photo.url, photo.crop);
  const save = async () => {
    if (!framing.isChanged || (await reply.framePhoto(photo.id, framing.crop))) onClose();
  };
  const remove = async () => {
    if (await reply.removePhoto(photo.id)) onClose();
  };

  return (
    <Modal label={t("momentEditor.title")} onClose={onClose}>
      <Flash flash={reply.flash} />
      <FrameEditor
        photo={photo.url}
        framing={framing}
        caption={t("moment", { ns: "common" })}
        busy={reply.busy}
        onSave={() => void save()}
        onDelete={() => void remove()}
        onClose={onClose}
      />
    </Modal>
  );
}
