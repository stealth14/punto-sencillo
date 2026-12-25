"use client";

import { useEffect, useRef } from "react";
import { type OrderItem, type TableNumber, TABLE_NUMBERS, money, total } from "./models";
import { Icon } from "./icons";

export default function OrderConfirmPrompt({ items, busy, error, orderNumber, numberLoading, tableNumber, selectTable, cancel, confirm }: {
  items: OrderItem[];
  busy: boolean;
  error: string;
  orderNumber: number | null;
  numberLoading: boolean;
  tableNumber: TableNumber | undefined;
  selectTable: (table: TableNumber) => void;
  cancel: () => void;
  confirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);

  return <dialog ref={dialog} className="order-confirm-dialog checkout-confirm-dialog" aria-labelledby="order-confirm-title"
    onCancel={event => event.preventDefault()}>
    <div className="order-confirm-content">
      <h2 id="order-confirm-title" className="order-confirm-number">Orden N.º<strong aria-busy={numberLoading}>{orderNumber === null ? (numberLoading ? "Consultando…" : "—") : orderNumber}</strong></h2>
      <div className="order-confirm-total"><span>Total</span><strong>{money(total(items))}</strong></div>
      <fieldset className="order-table-picker" disabled={busy}>
        <legend>Seleccionar mesa</legend>
        <div className="order-table-grid">
          {TABLE_NUMBERS.map(number => <button key={number} type="button" className="order-table-button"
            aria-label={"Mesa " + number} aria-pressed={tableNumber === number} onClick={() => selectTable(number)}>{number}</button>)}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="order-confirm-actions">
        <button type="button" className="secondary-action" disabled={busy || numberLoading} onClick={cancel} autoFocus>Cancelar</button>
        <button type="button" className="primary confirm-order-action" disabled={busy || numberLoading || orderNumber === null || tableNumber === undefined || !items.length} onClick={confirm}><Icon name="check"/>{busy ? "Guardando…" : "Confirmar"}</button>
      </div>
    </div>
  </dialog>;
}
