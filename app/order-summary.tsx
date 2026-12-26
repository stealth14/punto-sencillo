import { useEffect, useRef, useState } from "react";
import { type OrderItem, money, orderItemName } from "./models";
import { Icon } from "./icons";
import ActionConfirmPrompt from "./action-confirm-prompt";
import CheckoutTotal from "./checkout-total";

type SummaryProps = {
  items: OrderItem[];
  busy: boolean;
  editable: boolean;
  editing: boolean;
  lockedItemIds?: ReadonlySet<string>;
  lastAddedItemId?: string;
  adjust: (id: string, delta: number) => void;
  remove: (id: string) => void;
  toggleCrossout: (id: string) => void;
};

export default function OrderSummary(props: SummaryProps & { confirm: () => void }) {
  const { items, busy, editable, editing, confirm } = props;
  return <><OrderSummaryItems {...props}/>
    <CheckoutTotal items={items} action={<button type="button" className={"primary " + (editing ? "edit-order-action" : "confirm-order-action")} disabled={busy || !editable || !items.length} onClick={confirm}><Icon name={editing ? "edit" : "check"}/>{busy ? "Guardando…" : editing ? "Editar" : "Crear orden"}</button>}/>
  </>;
}

export function OrderSummaryItems({ items, busy, editable, editing, lockedItemIds, lastAddedItemId, adjust, remove, toggleCrossout }: SummaryProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [removalId, setRemovalId] = useState<string | null>(null);
  const pendingRemoval = items.find(item => item.id === removalId);
  const canCrossOut = (id: string) => editing && (lockedItemIds?.has(id) ?? true);
  const pendingCrossout = !!pendingRemoval && canCrossOut(pendingRemoval.id);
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
  const actionLabel = pendingCrossout ? pendingRemoval?.crossedOut ? "Restaurar" : "Tachar" : "Quitar";
  return <><section className={"card summary checkout-summary workspace-summary review-summary" + (editing ? " editing-summary" : "")}>
            {!items.length ? <div className="empty checkout-empty"><Icon name="bag"/><h3>Orden vacía</h3></div> :
              <div className="summary-items" ref={listRef}>
              {items.map(item => <div className={"summary-item" + (item.crossedOut ? " crossed-out" : "")} key={item.id} data-line-id={item.id}>
                <div className="summary-item-name">
                  <strong>{item.name}</strong>
                  {item.variantName && <small className="summary-variant">{item.variantName}</small>}
                  <small className="summary-unit-price">{money(item.priceCents)} / u.</small>
                </div>
                <div className={"tap-counter" + (lockedItemIds?.has(item.id) ? " locked-quantity" : "")}>
                  {!lockedItemIds?.has(item.id) &&
                  <button type="button" aria-label={"Restar " + orderItemName(item)} disabled={busy || !editable || !!item.crossedOut} onClick={() => item.quantity === 1 ? setRemovalId(item.id) : adjust(item.id,-1)}><Icon name="minus"/></button>
                  }
                  <strong aria-label={"Cantidad de " + orderItemName(item)}>{item.quantity}</strong>
                  {!lockedItemIds?.has(item.id) &&
                  <button type="button" aria-label={"Sumar " + orderItemName(item)} disabled={busy || !editable || !!item.crossedOut || item.quantity >= 9999} onClick={() => adjust(item.id,1)}><Icon name="plus"/></button>
                  }
                </div>
                <strong className="summary-line-total">{money(item.quantity * item.priceCents)}</strong>
                {canCrossOut(item.id) ? <button type="button" className={"summary-crossout" + (item.crossedOut ? " restore" : "")}
                  aria-label={(item.crossedOut ? "Restaurar " : "Tachar ") + orderItemName(item)} disabled={busy || !editable} onClick={() => setRemovalId(item.id)}>{item.crossedOut ? "Restaurar" : "Tachar"}</button> :
                  <button type="button" className="summary-remove" aria-label={"Quitar " + orderItemName(item)} disabled={busy || !editable} onClick={() => setRemovalId(item.id)}><Icon name="trash"/></button>}
              </div>)}
            </div>}
          </section>
            {pendingRemoval && <ActionConfirmPrompt title={<>¿{actionLabel} <strong className="action-product-name">{orderItemName(pendingRemoval)}</strong>?</>}
              confirmLabel={actionLabel} cancelLabel="Cancelar" busy={busy || !editable}
              cancel={() => setRemovalId(null)} confirm={() => {
                if (busy || !editable) return;
                setRemovalId(null);
                if (pendingCrossout) toggleCrossout(pendingRemoval.id);
                else remove(pendingRemoval.id);
              }}/>}
          </>;
}
