import type { ReactNode } from "react";
import { type OrderItem, money, total } from "./models";

export default function CheckoutTotal({ items, action }: { items: OrderItem[]; action?: ReactNode }) {
  const quantity = items.reduce((sum, item) => sum + (item.crossedOut ? 0 : item.quantity), 0);
  return <section className="checkout-total-bar" aria-label="Total de la orden">
    <div className="total" aria-live="polite" aria-atomic="true">Total<strong>{items.length ? money(total(items)) : "$00.00"}</strong></div>
    <div className="checkout-total-side">
      {action ?? <span className="checkout-product-count" aria-live="polite" aria-atomic="true">{quantity} {quantity === 1 ? "producto" : "productos"}</span>}
    </div>
  </section>;
}
