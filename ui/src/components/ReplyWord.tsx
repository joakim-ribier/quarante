// Her word on the gift, in "Mon souvenir": written by hand under its
// picture as she types, unless she unticks it (CaptureComposer keeps it).
// Locked (the admin's preview), it shows, untouchable.

import { useTranslation } from "react-i18next";
import "./ReplyWord.css";

/** What two lines under the picture hold, her name after it (the server
 *  takes more: gift/reply.go). */
const WORD_MAX = 120;

interface Props {
  value: string;
  onChange: (word: string) => void;
  isLocked: boolean;
  /** Whether it is written on the picture. */
  isShown: boolean;
  onShownChange: (isShown: boolean) => void;
}

export function ReplyWord({ value, onChange, isLocked, isShown, onShownChange }: Props) {
  const { t } = useTranslation("visitor");
  const left = WORD_MAX - value.length;
  return (
    <div className="reply-word">
      <textarea
        value={value}
        maxLength={WORD_MAX}
        rows={3}
        placeholder={t("replyWord.placeholder")}
        aria-label={t("replyWord.label")}
        disabled={isLocked}
        onChange={(e) => onChange(e.target.value)}
      />
      {!isLocked && (
        <span className={"reply-word-left" + (left < 0 ? " over" : "")} aria-live="polite">
          {left >= 0 ? t("replyWord.left", { count: left }) : t("replyWord.over", { count: -left })}
        </span>
      )}
      <label className="reply-word-shown">
        <input type="checkbox" checked={isShown} onChange={(e) => onShownChange(e.target.checked)} />
        {t("replyWord.shown")}
      </label>
    </div>
  );
}
