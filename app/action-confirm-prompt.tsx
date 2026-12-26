"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export default function ActionConfirmPrompt({
  title, description, confirmLabel, cancelLabel = "Volver", busyLabel = "Procesando...",
  busy = false, error = "", cancel, confirm,
}: {
  title: ReactNode;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  error?: string;
  cancel: () => void;
  confirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={dialog} className="order-confirm-dialog action-confirm-dialog" role="alertdialog"
    aria-labelledby={id + "-title"} aria-describedby={description ? id + "-description" : undefined}
    onCancel={event => { event.preventDefault(); if (!busy) cancel(); }}
    onClick={event => { if (!busy && event.target === event.currentTarget) cancel(); }}>
    <div className="order-confirm-content">
      <h2 id={id + "-title"}>{title}</h2>
      {description && <p id={id + "-description"}>{description}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="order-confirm-actions">
        <button type="button" className="secondary-action" disabled={busy} onClick={cancel} autoFocus>{cancelLabel}</button>
        <button type="button" className="primary destructive-confirm-action" disabled={busy}
          onClick={confirm}>{busy ? busyLabel : confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
