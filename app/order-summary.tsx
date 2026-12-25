import { useEffect, useRef } from "react";
import { type OrderItem, money, orderItemName, total } from "./models";
import { Icon } from "./icons";

export default function OrderSummary({ items, busy, editable, editing, lastAddedItemId, adjust, remove, confirm }: {
  items: OrderItem[];
  busy: boolean;
  editable: boolean;
  editing: boolean;
  lastAddedItemId?: string;
  adjust: (id: string, delta: number) => void;
  remove: (id: string) => void;
  confirm: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (!list || !lastAddedItemId) return;
    const row = Array.from(list.children).find(child => child.getAttribute("data-line-id") === lastAddedItemId);
    if (!row) return;
    const bounds = list.getBoundingClientRect();
    const itemBounds = row.getBoundingClientRect();
    if (itemBounds.bottom > bounds.bottom) list.scrollTop += itemBounds.bottom - bounds.bottom;
    else if (itemBounds.top < bounds.top) list.scrollTop -= bounds.top - itemBounds.top;
  }, [items, lastAddedItemId]);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className="card summary checkout-summary workspace-summary review-summary">
            <h2><span><Icon name="receipt"/></span>Resumen de orden<b>{count}</b></h2>
            {!items.length ? <div className="empty checkout-empty"><Icon name="bag"/><h3>Tu orden está vacía</h3></div> :
              <div className="summary-items" ref={listRef}>
              {items.map(item => <div className="summary-item" key={item.id} data-line-id={item.id}>
                <div className="summary-item-name">
                  <strong>{item.name}</strong>
                  {item.variantName && <small className="summary-variant">{item.variantName}</small>}
                  <small>{money(item.priceCents)} / u.</small>
                </div>
                <div className="tap-counter">
                  <button type="button" aria-label={"Restar " + orderItemName(item)} disabled={busy || !editable} onClick={() => adjust(item.id,-1)}><Icon name="minus"/></button>
                  <strong aria-label={"Cantidad de " + orderItemName(item)}>{item.quantity}</strong>
                  <button type="button" aria-label={"Sumar " + orderItemName(item)} disabled={busy || !editable || item.quantity >= 9999} onClick={() => adjust(item.id,1)}><Icon name="plus"/></button>
                </div>
                <strong className="summary-line-total">{money(item.quantity * item.priceCents)}</strong>
                <button className="summary-remove" aria-label={"Quitar " + orderItemName(item)} disabled={busy || !editable} onClick={() => remove(item.id)}><Icon name="trash"/></button>
              </div>)}
            </div>}
            <div className="workspace-summary-footer">
              <div className="total" aria-live="polite">Total<strong>{items.length ? money(total(items)) : "$00.00"}</strong></div>
              <div className="workspace-summary-actions">
                <button className={"primary " + (editing ? "edit-order-action" : "confirm-order-action")} disabled={busy || !editable || !items.length} onClick={confirm}><Icon name={editing ? "edit" : "check"}/>{busy ? "Guardando…" : editing ? "Editar" : "Confirmar orden"}</button>
              </div>
            </div>
          </section>;
}
