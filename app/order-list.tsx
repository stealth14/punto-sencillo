import { Icon } from "./icons";
import { type Order, money, total } from "./models";
import { formatOrderCreationTime, formatOrderCreationDate } from "./order-date";

export default function OrderList({ orders, now, selectedId, busy, select, edit }: {
  orders: Order[];
  now: number;
  selectedId: string | null;
  busy: boolean;
  select: (id: string) => void;
  edit: (order: Order) => void;
}) {
  return <section className="history-order-list" aria-label="Órdenes guardadas">
    <div className="orders-total" aria-live="polite" aria-atomic="true">
      <span>Total órdenes</span><strong>{money(orders.reduce((sum, order) => sum + total(order.items), 0))}</strong>
    </div>
    {!orders.length && <div className="empty"><h3>Aún no hay órdenes</h3></div>}
    {orders.map(order => {
      const selected = selectedId === order.id;
      const actionsId = "order-actions-" + order.id;
      const heading = <span className="history-order-heading">
            <span className="history-order-identity">
              <span className="history-order-number">#{order.number}</span>
              <time className="history-order-time" dateTime={order.createdAt} title={formatOrderCreationDate(order.createdAt)}>{formatOrderCreationTime(order.createdAt, now)}</time>
            </span>
            <strong className="history-order-total">{money(total(order.items))}</strong>
          </span>;
      return <article className={"history-order-row" + (selected ? " selected" : "")} key={order.id}>
          <button type="button" className="history-order-select" aria-expanded={selected}
            aria-controls={selected ? actionsId : undefined} disabled={busy} onClick={() => select(order.id)}>{heading}</button>
          {selected && <div id={actionsId} className="history-order-actions">
            <button type="button" className="history-edit-action" aria-label="Editar orden" disabled={busy} onClick={() => edit(order)}><Icon name="edit"/>Editar</button>
          </div>}
      </article>;
    })}
  </section>;
}
