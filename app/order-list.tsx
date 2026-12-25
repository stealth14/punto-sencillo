import Link from "next/link";
import { Icon } from "./icons";
import { type Order, money, orderItemName, total } from "./models";
import { formatOrderCreationTime, formatOrderCreationDate } from "./order-date";

export default function OrderList({ orders, now, selectedId, busy, select, remove }: {
  orders: Order[];
  now: number;
  selectedId: string | null;
  busy: boolean;
  select: (id: string) => void;
  remove: (order: Order) => void;
}) {
  return <section className="history-order-list" aria-label="Órdenes guardadas">
    {!orders.length && <div className="empty"><h3>Aún no hay órdenes</h3></div>}
    {orders.map(order => {
      const selected = selectedId === order.id;
      const actionsId = "order-actions-" + order.id;
      return <article className={"history-order-row" + (selected ? " selected" : "")} key={order.id}>
        <button type="button" className="history-order-select" aria-expanded={selected}
          aria-controls={selected ? actionsId : undefined} disabled={busy} onClick={() => select(order.id)}>
          <span className="history-order-heading">
            <span className="history-order-identity">
              <span className="history-order-number">Orden #{order.number}</span>
              <span className="history-order-table-total">
                {order.tableNumber !== undefined && <span className="history-order-table">Mesa {order.tableNumber}</span>}
                <strong className="history-order-total">{money(total(order.items))}</strong>
              </span>
            </span>
            <time className="history-order-time" dateTime={order.createdAt} title={formatOrderCreationDate(order.createdAt)}>{formatOrderCreationTime(order.createdAt, now)}</time>
          </span>
          <span className="history-order-products">{order.items.map(item => item.quantity + " × " + orderItemName(item)).join(", ")}</span>
        </button>
        {selected && <div id={actionsId} className="history-order-actions">
          <Link className="history-edit-action" aria-label="Editar orden" href={"/order?id=" + encodeURIComponent(order.id)}><Icon name="edit"/>Editar</Link>
          <button type="button" className="history-delete-action" aria-label="Eliminar orden" disabled={busy} onClick={() => remove(order)}><Icon name="trash"/>Eliminar</button>
        </div>}
      </article>;
    })}
  </section>;
}
