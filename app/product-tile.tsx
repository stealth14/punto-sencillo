import AddItemButton from "./add-item-button";
import { type Item, type OrderItem, money, productPrice, matchesProduct } from "./models";

export default function ProductTile({ product, items, busy, choose }: {
  product: Item;
  items: OrderItem[];
  busy: boolean;
  choose: () => void;
}) {
  const hasVariants = !!product.variants?.length;
  const selected = items.find(item => matchesProduct(item, product));
  const selectedCount = items.filter(item => (item.productId ?? item.id) === product.id).reduce((sum, item) => sum + item.quantity, 0);
  const price = hasVariants ? productPrice(product) : money(selected?.priceCents ?? product.priceCents);

  return <div className={"product-tile" + (selectedCount ? " selected" : "")}>
    <div className="tile-heading">
      <div className="tile-info"><strong>{product.name}</strong>{hasVariants && <small className="tile-variant-label">{product.variants!.length} opciones</small>}</div>
      {selectedCount > 0 && <span className="tile-count" aria-label={`${selectedCount} en la orden`}>{selectedCount}</span>}
    </div>
    <div className="tile-footer"><span className="tile-price">{price}</span>
      <AddItemButton label={hasVariants ? `Elegir ${product.variantLabel || "variante"} de ${product.name}` : `Agregar ${product.name}, ${price}`}
        disabled={busy || (!hasVariants && (selected?.quantity === 9999 || (!selected && items.length >= 1000)))} add={choose}/>
    </div>
  </div>;
}
