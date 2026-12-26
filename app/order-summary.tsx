import { useEffect, useRef, useState } from "react";
import { type OrderItem, money, orderItemName } from "./models";
import { Icon } from "./icons";
import ActionConfirmPrompt from "./action-confirm-prompt";
import CheckoutTotal from "./checkout-total";

export default function OrderSummary({ items, busy, editable, editing, lastAddedItemId, adjust, remove, toggleCrossout, confirm }: {
  items: OrderItem[];
  busy: boolean;
  editable: boolean;
  editing: boolean;
  lastAddedItemId?: string;
  adjust: (id: string, delta: number) => void;
  remove: (id: string) => void;
  toggleCrossout: (id: string) => void;
  confirm: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [removalId, setRemovalId] = useState<string | null>(null);
  const pendingRemoval = items.find(item => item.id === removalId);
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
  const actionLabel = editing ? pendingRemoval?.crossedOut ? "Restaurar" : "Tachar" : "Quitar";
  return <><section className={"card summary checkout-summary workspace-summary review-summary" + (editing ? " editing-summary" : "")}>
            {!items.length ? <div className="empty checkout-empty"><Icon name="bag"/><h3>Orden vacía</h3></div> :
              <div className="summary-items" ref={listRef}>
              {items.map(item => <div className={"summary-item" + (item.crossedOut ? " crossed-out" : "")} key={item.id} data-line-id={item.id}>
                <div className="summary-item-name">
                  <strong>{item.name}</strong>
                  {item.variantName && <small className="summary-variant">{item.variantName}</small>}
                  <small>{money(item.priceCents)} / u.</small>
                </div>
                <div className="tap-counter">
                  <button type="button" aria-label={"Restar " + orderItemName(item)} disabled={busy || !editable || !!item.crossedOut} onClick={() => item.quantity === 1 ? setRemovalId(item.id) : adjust(item.id,-1)}><Icon name="minus"/></button>
                  <strong aria-label={"Cantidad de " + orderItemName(item)}>{item.quantity}</strong>
                  <button type="button" aria-label={"Sumar " + orderItemName(item)} disabled={busy || !editable || !!item.crossedOut || item.quantity >= 9999} onClick={() => adjust(item.id,1)}><Icon name="plus"/></button>
                </div>
                <strong className="summary-line-total">{money(item.quantity * item.priceCents)}</strong>
                {editing ? <button type="button" className={"summary-crossout" + (item.crossedOut ? " restore" : "")}
                  aria-label={(item.crossedOut ? "Restaurar " : "Tachar ") + orderItemName(item)} disabled={busy || !editable} onClick={() => setRemovalId(item.id)}>{item.crossedOut ? "Restaurar" : "Tachar"}</button> :
                  <button type="button" className="summary-remove" aria-label={"Quitar " + orderItemName(item)} disabled={busy || !editable} onClick={() => setRemovalId(item.id)}><Icon name="trash"/></button>}
              </div>)}
            </div>}
          </section>
            <CheckoutTotal items={items} action={<button type="button" className={"primary " + (editing ? "edit-order-action" : "confirm-order-action")} disabled={busy || !editable || !items.length} onClick={confirm}><Icon name={editing ? "edit" : "check"}/>{busy ? "Guardando…" : editing ? "Editar" : "Confirmar orden"}</button>}/>
            {pendingRemoval && <ActionConfirmPrompt title={`¿${actionLabel} producto?`} description={orderItemName(pendingRemoval)}
              confirmLabel={actionLabel} cancelLabel="Cancelar" busy={busy || !editable}
              cancel={() => setRemovalId(null)} confirm={() => {
                if (busy || !editable) return;
                setRemovalId(null);
                if (editing) toggleCrossout(pendingRemoval.id);
                else remove(pendingRemoval.id);
              }}/>}
          </>;
}
