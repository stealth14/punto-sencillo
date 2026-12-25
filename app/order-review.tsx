import Link from "next/link";
import { type Order, type OrderItem, money, total } from "./models";
import { Icon } from "./icons";

export function OrderReview({ items, busy, editing, back, save }: {
  items: OrderItem[];
  busy: boolean;
  editing: boolean;
  back: () => void;
  save: () => void;
}) {
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className="card review-card" aria-labelledby="review-heading">
    <div className="review-title">
      <h2 id="review-heading">Revisar orden</h2>
      <span>{count} {count === 1 ? "unidad" : "unidades"}</span>
    </div>
    <div className="review-table-wrap">
      <table className="review-table">
        <thead><tr><th scope="col">Producto</th><th scope="col">Cant.</th><th scope="col">Precio</th><th scope="col">Subtotal</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}>
          <td><strong>{item.name}</strong>{item.variantName && <small>{item.variantName}</small>}</td>
          <td>{item.quantity}</td>
          <td>{money(item.priceCents)}</td>
          <td><strong>{money(item.priceCents * item.quantity)}</strong></td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="total review-total">Total<strong>{money(total(items))}</strong></div>
    <div className="review-actions">
      <button type="button" className="secondary-action" disabled={busy} onClick={back}><Icon name="arrowLeft"/>Volver a productos</button>
      <button type="button" className={"primary " + (editing ? "edit-order-action" : "confirm-order-action")} disabled={busy || !items.length} onClick={save}><Icon name={editing ? "edit" : "check"}/>{busy ? "Guardando…" : editing ? "Editar" : "Confirmar orden"}</button>
    </div>
  </section>;
}

export function OrderConfirmation({ order, editing, startNew }: { order: Order; editing: boolean; startNew: () => void }) {
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className="card confirmation-card" aria-label="Orden confirmada">
    <div className="confirmation-icon"><Icon name="check"/></div>
    <h2>{editing ? "Orden actualizada" : "Orden guardada"}</h2>
    <p>La orden se ha registrado correctamente.</p>
    <div className="confirmation-details">
      <div><span>Orden</span><strong>#{order.id.slice(0, 8).toUpperCase()}</strong></div>
      <div><span>Productos</span><strong>{count}</strong></div>
      <div className="confirmation-total"><span>Total</span><strong>{money(total(order.items))}</strong></div>
    </div>
    <button className="primary" type="button" onClick={startNew}><Icon name="plus"/>Nueva orden</button>
    <Link className="secondary-action confirmation-history" href="/history">Ver historial</Link>
  </section>;
}
