import { type OrderItem, money, total } from "./models";
import { Icon } from "./icons";

export default function CheckoutTotal({ items, disabled, review }: { items: OrderItem[]; disabled: boolean; review: () => void }) {
  return <section className="checkout-total-bar" aria-label="Total de la orden">
    <div className="total" aria-live="polite">Total<strong>{items.length ? money(total(items)) : "$00.00"}</strong></div>
    <button className="primary checkout-review-action" type="button" disabled={disabled || !items.length} onClick={review}>Revisar orden<Icon name="arrowRight"/></button>
  </section>;
}
