import { useEffect, useRef, useState } from "react";
import { money, total, type Order, type OrderItem } from "./models";
import { OrderSummaryItems } from "./order-summary";
import OrderProductPicker from "./order-product-picker";
import { Icon } from "./icons";

export default function InlineOrderEditor({ order, busy, hasChanges, error, changeItems, cancel, confirm }: {
  order: Order;
  busy: boolean;
  hasChanges: boolean;
  error: string;
  changeItems: (update: (items: OrderItem[]) => OrderItem[]) => void;
  cancel: () => void;
  confirm: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lockedItemIds] = useState(() => new Set(order.items.map(item => item.id)));
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { addButton.current?.focus({ preventScroll: true }); }, []);

  return <section className="inline-order-editor" aria-label={`Editar orden ${order.number}`} aria-busy={busy}>
    <OrderSummaryItems items={order.items} busy={busy} editable={!busy} editing lockedItemIds={lockedItemIds}
      adjust={(id, delta) => changeItems(items => items.map(item => item.id === id && !lockedItemIds.has(id) && !item.crossedOut
        ? { ...item, quantity: Math.min(9999, Math.max(1, item.quantity + delta)) } : item))}
      remove={id => { if (!lockedItemIds.has(id)) changeItems(items => items.filter(item => item.id !== id)); }}
      toggleCrossout={id => { if (lockedItemIds.has(id)) changeItems(items => items.map(item => item.id === id ? { ...item, crossedOut: !item.crossedOut } : item)); }}/>
    <button type="button" className="inline-add-product" ref={addButton} disabled={busy} onClick={() => setPickerOpen(true)}><Icon name="plus"/>Agregar producto</button>
    <div className="inline-order-footer">
      {error && <p role="alert">{error}</p>}
      <div className="inline-order-total" aria-live="polite" aria-atomic="true"><span>Total orden</span><strong>{money(total(order.items))}</strong></div>
      <div className="inline-order-actions">
        <button type="button" className="secondary-action" disabled={busy} onClick={cancel}>Cancelar</button>
        <button type="button" className="primary confirm-order-action" disabled={busy || !hasChanges} onClick={confirm}><Icon name="check"/>{busy ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </div>
    {pickerOpen && <OrderProductPicker items={order.items} lockedItemIds={lockedItemIds} confirm={items => {
      changeItems(() => items);
      setPickerOpen(false);
    }} close={() => setPickerOpen(false)}/>}
  </section>;
}
