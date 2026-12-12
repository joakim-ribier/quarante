// A text she will read, with a gift in its corner that opens a block of
// emojis: a touch adds one where the cursor is, or at the end when the field is
// not being written in. The browser opens and closes the block (popover): a
// click beside it or Escape, which leaves a window around it open.

import { useId, useRef, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Gift } from "../../components/icons";
import { EMOJI_AN } from "../../lib/emoji";
import "./EmojiField.css";

const EMOJIS = [EMOJI_AN, "😊", "😉", "🥰", "😘", "😍", "🥳", "❤️", "💋", "🌹", "✨", "☀️", "🎁", "🎂", "🎉", "🥂", "💌", "🌴"] as const;

/** Pressing a button leaves the cursor in the field. */
const keepCursor = (e: MouseEvent) => e.preventDefault();

interface Props {
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  placeholder?: string;
  help?: string;
  isMultiline?: boolean;
}

export function EmojiField({ label, value, maxLength, onChange, placeholder, help, isMultiline = false }: Props) {
  const { t } = useTranslation("admin");
  const id = useId();
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const add = (emoji: string) => {
    const el = field.current;
    const isWriting = el !== null && document.activeElement === el;
    const start = isWriting ? (el.selectionStart ?? value.length) : value.length;
    const end = isWriting ? (el.selectionEnd ?? start) : start;
    const next = value.slice(0, start) + emoji + value.slice(end);
    if (next.length > maxLength) return;
    // The new text is in the field before the cursor is put back after the emoji.
    flushSync(() => onChange(next));
    if (isWriting) el.setSelectionRange(start + emoji.length, start + emoji.length);
  };

  const Field = isMultiline ? "textarea" : "input";
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="emoji-control">
        <Field
          id={id}
          ref={field}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="emoji-toggle"
          popoverTarget={`${id}-emojis`}
          aria-label={t("shared.emojis", { field: label })}
          onMouseDown={keepCursor}
        >
          <Gift />
        </button>
        <div id={`${id}-emojis`} className="emojis" popover="auto" role="group" aria-label={t("shared.emojis", { field: label })}>
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={emoji === EMOJI_AN ? "AN" : undefined}
              onMouseDown={keepCursor}
              onClick={() => add(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
      {help && <small className="help">{help}</small>}
    </div>
  );
}
