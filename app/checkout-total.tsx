import { type OrderItem, money, total } from "./models";
import { Icon } from "./icons";

export default function CheckoutTotal({ items, disabled, review }: { items: OrderItem[]; disabled: boolean; review: () => void }) {
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  return <section className="checkout-total-bar" aria-label="Total de la orden">
    <div className="checkout-total-details" aria-live="polite" aria-atomic="true">
      <div className="total">Total<strong>{items.length ? money(total(items)) : "$00.00"}</strong></div>
      <span className="checkout-product-count">{quantity} {quantity === 1 ? "producto" : "productos"}</span>
    </div>
    <button className="primary checkout-review-action" type="button" disabled={disabled || !items.length} onClick={review}>Revisar orden<Icon name="arrowRight"/></button>
  </section>;
}
