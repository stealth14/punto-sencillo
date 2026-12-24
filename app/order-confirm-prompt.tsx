"use client";

import { useEffect, useRef } from "react";
import { type OrderItem, money, total } from "./models";
import { Icon } from "./icons";

export default function OrderConfirmPrompt({ items, busy, editing, error, cancel, confirm }: {
  items: OrderItem[];
  busy: boolean;
  editing: boolean;
  error: string;
  cancel: () => void;
  confirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);

  return <dialog ref={dialog} className="order-confirm-dialog" aria-labelledby="order-confirm-title"
    aria-describedby="order-confirm-description"
    onCancel={event => { event.preventDefault(); if (!busy) cancel(); }}
    onClick={event => { if (!busy && event.target === event.currentTarget) cancel(); }}>
    <div className="order-confirm-content">
      <h2 id="order-confirm-title">{editing ? "¿Guardar cambios?" : "¿Confirmar orden?"}</h2>
      <p id="order-confirm-description">{editing ? "Se actualizará la orden." : "Se registrará la orden con los productos seleccionados."}</p>
      <div className="order-confirm-total"><span>Total</span><strong>{money(total(items))}</strong></div>
      {error && <p role="alert">{error}</p>}
      <div className="order-confirm-actions">
        <button type="button" className="secondary-action" disabled={busy} onClick={cancel} autoFocus>Cancelar</button>
        <button type="button" className="primary confirm-order-action" disabled={busy || !items.length} onClick={confirm}><Icon name="check"/>{busy ? "Guardando…" : "Confirmar"}</button>
      </div>
    </div>
  </dialog>;
}
