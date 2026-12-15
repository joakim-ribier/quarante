// Asks before something that cannot be undone, and says what will be lost.
// For the most serious, by typing a word: harder to say yes to by reflex than
// a click.

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "../../components/Modal";

interface Props {
  title: string;
  /** The word to type, case aside; without it, a click is enough. */
  word?: string;
  /** The confirming button's text. */
  action: string;
  /** Whether it loses something: the button in red. Otherwise the usual one. */
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** What will happen. */
  children: ReactNode;
}

export function ConfirmDialog({ title, word, action, isDanger = true, onConfirm, onCancel, children }: Props) {
  const { t } = useTranslation("admin");
  const [typed, setTyped] = useState("");
  const isConfirmed = !word || typed.trim().toLowerCase() === word;

  return (
    <Modal label={title} onClose={onCancel}>
      <form
        className="confirm"
        onSubmit={(e) => {
          e.preventDefault();
          if (isConfirmed) onConfirm();
        }}
      >
        <h2>{title}</h2>
        <div className="help">{children}</div>
        {word && (
          <label className="field">
            <span>{t("confirm.type", { word })}</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
          </label>
        )}
        <div className="btns">
          <button type="button" className="btn light" onClick={onCancel}>
            {t("shared.cancel")}
          </button>
          <button type="submit" className={isDanger ? "btn danger" : "btn"} disabled={!isConfirmed}>
            {action}
          </button>
        </div>
      </form>
    </Modal>
  );
}
