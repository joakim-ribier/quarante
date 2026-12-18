// A window over the page, in the middle of the screen wherever the page is
// scrolled: the browser's modal dialog. Escape or a click beside it closes.

import { useEffect, useRef, type ReactNode } from "react";
import { useToastLayer } from "./Toasts";
import "./Modal.css";

interface Props {
  /** Read by screen readers as the window's name. */
  label: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ label, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Whether the press started beside it: a text selected inside and let go
  // beside it clicks the dialog too, and must not close it.
  const pressedBeside = useRef(false);
  useToastLayer(dialog);

  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-label={label}
      onCancel={(e) => {
        // Its own cancel only (Escape): a photo picker closed without a
        // pick sends one too, bubbling up from its input.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      // The backdrop is the dialog itself: a click there, not on its content,
      // pressed there too.
      onPointerDown={(e) => (pressedBeside.current = e.target === e.currentTarget)}
      onClick={(e) => e.target === e.currentTarget && pressedBeside.current && onClose()}
    >
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
