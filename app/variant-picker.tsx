import { useEffect, useRef } from "react";
import { type Item, type ItemVariant, type OrderItem, money, matchesProduct } from "./models";
import { Icon } from "./icons";
import AddItemButton from "./add-item-button";

export default function VariantPicker({ product, items, countItems, lockedItemIds, busy, choose, close }: {
  product: Item;
  items: OrderItem[];
  countItems?: OrderItem[];
  lockedItemIds?: ReadonlySet<string>;
  busy: boolean;
  choose: (variant: ItemVariant) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={dialog} className="variant-dialog" aria-labelledby="variant-title" aria-describedby="variant-description"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}
    onClick={event => { if (!busy && event.target === event.currentTarget) close(); }}>
    <div className="variant-dialog-content">
    <div className="variant-dialog-header">
      <div><h2 id="variant-title">{product.name}</h2><p id="variant-description">Selecciona {product.variantLabel?.toLocaleLowerCase("es") || "una opción"}</p></div>
      <button className="variant-dialog-close" aria-label="Cerrar" type="button" disabled={busy} onClick={close} autoFocus><Icon name="close"/></button>
    </div>
    <div className="variant-options">
      {product.variants?.map(variant => {
        const matching = items.filter(item => !lockedItemIds?.has(item.id) && matchesProduct(item, product, variant));
        const existing = matching[0];
        const quantity = (countItems ? countItems.filter(item => !lockedItemIds?.has(item.id) && matchesProduct(item, product, variant)) : matching).reduce((sum, item) => sum + item.quantity, 0);
        const price = existing?.priceCents ?? variant.priceCents;
        return <div className="variant-option" key={variant.id}>
          <div><strong>{variant.name}</strong><span>{money(price)}</span>{quantity > 0 && <small>{quantity} {countItems ? "por agregar" : lockedItemIds ? "en esta edición" : "en la orden"}</small>}</div>
          <AddItemButton label={`Agregar ${product.name} — ${variant.name}, ${money(price)}`} disabled={busy || existing?.quantity === 9999 || (!existing && items.length >= 1000)} add={() => choose(variant)}/>
        </div>;
      })}
    </div>
    </div>
  </dialog>;
}
