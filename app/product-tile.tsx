import AddItemButton from "./add-item-button";
import { type Item, type OrderItem, money, matchesProduct } from "./models";

export default function ProductTile({ product, items, countItems, lockedItemIds, busy, choose }: {
  product: Item;
  items: OrderItem[];
  countItems?: OrderItem[];
  lockedItemIds?: ReadonlySet<string>;
  busy: boolean;
  choose: () => void;
}) {
  const hasVariants = !!product.variants?.length;
  const selected = items.find(item => !lockedItemIds?.has(item.id) && matchesProduct(item, product));
  const selectedCount = (countItems ?? items).filter(item => !lockedItemIds?.has(item.id) && !item.crossedOut && (item.productId ?? item.id) === product.id).reduce((sum, item) => sum + item.quantity, 0);
  const price = hasVariants ? "" : money(selected?.priceCents ?? product.priceCents);

  return <div className={"product-tile" + (selectedCount ? " selected" : "")}>
    <div className="tile-heading">
      <div className="tile-info"><strong>{product.name}</strong>{hasVariants && <small className="tile-variant-label">{product.variants!.length} {product.variants!.length === 1 ? "opción" : "opciones"}</small>}</div>
    </div>
    <div className="tile-footer">
      <div className="tile-meta">
        <span className="tile-count" data-empty={selectedCount === 0} aria-hidden={selectedCount === 0 || undefined}
        aria-label={selectedCount ? `${selectedCount} ${countItems ? "por agregar" : lockedItemIds ? "en esta edición" : "en la orden"}` : undefined} title={selectedCount ? String(selectedCount) : undefined}>{selectedCount > 999 ? "999+" : selectedCount}</span>
        <span className="tile-price">{price}</span>
      </div>
      <AddItemButton label={hasVariants ? `Elegir ${product.variantLabel || "variante"} de ${product.name}` : `Agregar ${product.name}, ${price}`}
        disabled={busy || (!hasVariants && (selected?.quantity === 9999 || (!selected && items.length >= 1000)))} add={choose}/>
    </div>
  </div>;
}
