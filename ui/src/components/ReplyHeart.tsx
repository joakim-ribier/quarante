// Her heart on an opened case: one touch sends it, another takes it back.
// Her word and her photos of the moment go on "Mon souvenir"
// (CaptureComposer). Without onChange (the admin's preview) it shows,
// untouchable.

import { useTranslation } from "react-i18next";
import type { CaseDetail } from "../api/types";
import type { ReplyActions } from "../hooks/useReply";
import { Heart } from "./icons";
import "./ReplyHeart.css";

interface Props {
  detail: CaseDetail;
  reply: ReplyActions;
  isLocked: boolean;
}

export function ReplyHeart({ detail, reply, isLocked }: Props) {
  const { t } = useTranslation("visitor");
  const heart = detail.reply?.heart ?? false;
  return (
    <button
      type="button"
      className={"reply-heart" + (heart ? " on" : "")}
      aria-pressed={heart}
      aria-label={t(heart ? "replyHeart.takeBack" : "replyHeart.send")}
      disabled={isLocked || reply.busy}
      // The heart shows it sent: no message.
      onClick={() => void reply.send({ heart: !heart, word: detail.reply?.word ?? "" }, "")}
    >
      <Heart filled={heart} size={30} />
    </button>
  );
}
