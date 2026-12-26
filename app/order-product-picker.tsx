import { useEffect, useRef, useState } from "react";
import { addOrderItem, type Item, type ItemVariant, type OrderItem, productCategory } from "./models";
import { requestCollection } from "./client-api";
import CategoryTabs from "./category-tabs";
import ProductTile from "./product-tile";
import VariantPicker from "./variant-picker";
import { Icon } from "./icons";

export function pendingProductItems(original: OrderItem[], draft: OrderItem[]) {
  const quantities = new Map(original.map(item => [item.id, item.quantity]));
  return draft.map(item => ({ ...item, quantity: item.quantity - (quantities.get(item.id) ?? 0) })).filter(item => item.quantity > 0 && !item.crossedOut);
}

export function AddProductsAction({ count, confirm }: { count: number; confirm: () => void }) {
  return <button type="button" className="primary confirm-order-action picker-add-products" disabled={count === 0} onClick={confirm}>
    <Icon name="check"/>Agregar {count} {count === 1 ? "producto" : "productos"}
  </button>;
}

export default function OrderProductPicker({ items, lockedItemIds, confirm, close }: {
  items: OrderItem[];
  lockedItemIds: ReadonlySet<string>;
  confirm: (items: OrderItem[]) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [products, setProducts] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState("");
  const [variantProduct, setVariantProduct] = useState<Item | null>(null);
  const [draftItems, setDraftItems] = useState(() => items);
  const pendingItems = pendingProductItems(items, draftItems);
  const pendingCount = pendingItems.reduce((sum, item) => sum + item.quantity, 0);

  function add(product: Item, variant?: ItemVariant) {
    const lineId = crypto.randomUUID();
    setDraftItems(current => addOrderItem(current, product, variant, lineId, lockedItemIds));
  }

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    let active = true;
    requestCollection<Item>("items").then(result => {
      if (active) setProducts(result);
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      element?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const categories = [...new Set(products.map(productCategory))].sort((a, b) => Number(b === "Almuerzos") - Number(a === "Almuerzos"));
  const activeCategory = categories.includes(category) ? category : categories[0] ?? "";
  return <>
    <dialog ref={dialog} className="variant-dialog order-product-dialog" aria-labelledby="order-product-picker-title"
      onCancel={event => { event.preventDefault(); if (!variantProduct) close(); }}>
      <div className="variant-dialog-content order-product-dialog-content">
        <div className="variant-dialog-header">
          <h2 id="order-product-picker-title">Agregar productos</h2>
          <button type="button" className="variant-dialog-close" aria-label="Cerrar" onClick={close} autoFocus><Icon name="close"/></button>
        </div>
        <div className="checkout-product-panel">
          {loading ? <p>Cargando productos…</p> : error ? <p role="alert">No se pudieron cargar los productos.</p> : !products.length ? <p>No hay productos.</p> :
            <CategoryTabs categories={categories} activeCategory={activeCategory} select={setCategory}>
              {group => <div className="product-grid">
                {products.filter(product => productCategory(product) === group).map(product => <ProductTile key={product.id} product={product} items={draftItems} countItems={pendingItems} lockedItemIds={lockedItemIds} busy={!!variantProduct}
                  choose={() => product.variants?.length ? setVariantProduct(product) : add(product)}/>)}
              </div>}
            </CategoryTabs>}
        </div>
        <div className="order-product-dialog-footer"><AddProductsAction count={pendingCount} confirm={() => confirm(draftItems)}/></div>
      </div>
    </dialog>
    {variantProduct && <VariantPicker product={variantProduct} items={draftItems} countItems={pendingItems} lockedItemIds={lockedItemIds} busy={false} close={() => setVariantProduct(null)}
      choose={variant => { add(variantProduct, variant); setVariantProduct(null); }}/>}
  </>;
}
