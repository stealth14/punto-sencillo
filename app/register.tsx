"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef, useReducer } from "react";
import { type Item, type ItemVariant, type OrderItem, type Order, money, total, productCategory, orderItemName } from "./models";
import { Icon } from "./icons";
import Header from "./header";
import VariantPicker from "./variant-picker";
import CategoryTabs from "./category-tabs";
import ProductTile from "./product-tile";
import OrderSummary from "./order-summary";
import CheckoutTotal from "./checkout-total";
import { checkoutReducer, initialCheckout } from "./checkout-state";
import { readReviewDraft, writeReviewDraft, clearReviewDraft, takeReviewDraft, markOrderSaved, takeOrderSavedNotice } from "./order-draft";
import OrderConfirmPrompt from "./order-confirm-prompt";
import ActionConfirmPrompt from "./action-confirm-prompt";
import { requestCollection } from "./client-api";
import { formatOrderCreationTime, formatOrderCreationDate } from "./order-date";

export default function Register({ view, id }: { view: "new" | "order" | "history" | "review"; id?: string }) {
  const router = useRouter();
  const history = view === "history";
  const reviewing = view === "review";
  const editorHref = id ? "/order?id=" + encodeURIComponent(id) : "/orders";
  const listView = history;
  const [orders, setOrders] = useState<Order[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [products, setProducts] = useState<Item[]>([]);
  const [checkout, dispatch] = useReducer(checkoutReducer, undefined, initialCheckout);
  const { step, items, category, confirmationOpen, notice, picker } = checkout;
  const variantProduct = picker.type === "variant" ? picker.product : null;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionPrompt, setActionPrompt] = useState<{ type: "cancel" } | { type: "delete"; order: Order } | null>(null);
  const saving = useRef(false);
  const reviewSession = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (listView) {
          const list = await requestCollection<Order>("orders");
          if (active) setOrders(list);
        } else if (reviewing) {
          const draft = readReviewDraft(id);
          reviewSession.current = !!draft;
          dispatch({ type: "load", items: draft?.items ?? [], editing: false, active: !!draft, category: draft?.category });
        } else {
          const [catalog, list] = await Promise.all([
            requestCollection<Item>("items"), id ? requestCollection<Order>("orders") : Promise.resolve([]),
          ]);
          if (!active) return;
          setProducts(catalog);
          let current: OrderItem[] = [];
          if (id) {
            const order = list.find(entry => entry.id === id);
            if (!order) throw new Error();
            current = order.items;
          }
          // Consume the handoff when returning from review; don't keep a resumable pending order.
          const draft = takeReviewDraft(id);
          reviewSession.current = false;
          dispatch({ type: "load", items: draft?.items ?? current, editing: !!id, active: !!draft, category: draft?.category,
            notice: !id && takeOrderSavedNotice() ? "Orden guardada correctamente." : "" });
        }
        if (active) setLoading(false);
      } catch {
        if (active) setError("No se pudo cargar la información. Vuelve a intentarlo.");
      }
    }
    void load();
    return () => { active = false; };
  }, [listView, id, reviewing, view]);

  useEffect(() => {
    if (!history) return;
    const interval = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(interval);
  }, [history]);

  useEffect(() => {
    if (reviewing && !loading && step === 2 && reviewSession.current) writeReviewDraft(id, { items, category });
  }, [items, category, step, reviewing, loading, id]);

  function openReview() {
    if (saving.current || busy || step !== 2 || !items.length || variantProduct) return;
    reviewSession.current = true;
    writeReviewDraft(id, { items, category });
    router.push("/orders/review" + (id ? "?id=" + encodeURIComponent(id) : ""));
  }

  function backToEditor() {
    if (saving.current || confirmationOpen) return;
    if (reviewSession.current) writeReviewDraft(id, { items, category });
    router.replace(editorHref);
  }

  function chooseProduct(product: Item) {
    if (busy || confirmationOpen || saving.current) return;
    if (step === 1) beginOrder();
    if (product.variants?.length) dispatch({ type: "selectVariant", product });
    else add(product);
  }

  function add(product: Item, variant?: ItemVariant) {
    dispatch({ type: "add", product, variant, lineId: crypto.randomUUID() });
    setError("");
  }

  function adjust(itemId: string, delta: number) {
    dispatch({ type: "adjust", id: itemId, delta });
    setError("");
  }

  function beginOrder() {
    reviewSession.current = false;
    clearReviewDraft(id);
    dispatch({ type: "begin" });
    setError("");
  }

  function cancelOrder() {
    if (saving.current || step !== 2 || confirmationOpen) return;
    setError("");
    setActionPrompt({ type: "cancel" });
  }

  function closeActionPrompt() {
    if (saving.current) return;
    setActionPrompt(null);
    setError("");
  }

  function discardOrder() {
    if (actionPrompt?.type !== "cancel" || saving.current || step !== 2 || confirmationOpen) return;
    setActionPrompt(null);
    reviewSession.current = false;
    clearReviewDraft(id);
    dispatch({ type: "cancelOrder" });
    setError("");
    if (id) router.push("/history");
  }

  function requestConfirmation() {
    if (saving.current || !items.length || step !== 2) return;
    setError("");
    dispatch({ type: "requestConfirmation" });
  }

  function cancelConfirmation() {
    if (saving.current) return;
    dispatch({ type: "cancelConfirmation" });
    setError("");
  }

  async function persist(remove?: Order) {
    if (saving.current || (!remove && (step !== 2 || !confirmationOpen || !items.length))) return;
    if (remove && (actionPrompt?.type !== "delete" || actionPrompt.order.id !== remove.id)) return;
    saving.current = true;
    setBusy(true); setError("");
    try {
      if (remove) {
        setOrders(await requestCollection<Order>("orders", "DELETE", { id: remove.id }));
        setActionPrompt(null);
      } else {
        const list = await requestCollection<Order>("orders", id ? "PUT" : "POST", { id, items });
        const saved = id ? list.find(order => order.id === id) : list[0];
        if (!saved) throw new Error("Saved order not returned");
        reviewSession.current = false;
        clearReviewDraft(id);
        dispatch({ type: "confirmed" });
        if (!id) markOrderSaved();
        router.replace(id ? "/history" : "/orders");
        window.scrollTo({ top: 0 });
      }
    } catch {
      setError("No se pudo guardar el cambio. Vuelve a intentarlo.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const categories = [...new Set(products.map(productCategory))].sort((a, b) => Number(b === "Almuerzos") - Number(a === "Almuerzos"));
  const activeCategory = categories.includes(category) ? category : categories[0];
  return <>
    <Header active={history ? "history" : "order"} backAction={reviewing ? { disabled: loading || busy || confirmationOpen, onClick: backToEditor } : undefined} orderAction={history || reviewing ? undefined : { active: step === 2, disabled: loading || busy || confirmationOpen, onClick: step === 2 ? cancelOrder : () => beginOrder() }}/>
    <main className={reviewing ? "order-review-main" : !listView ? "checkout-workspace-main" : undefined}>
      {!reviewing && (listView || id) && <div className="heading"><h1>{history ? "Historial de órdenes" : "Editar orden"}</h1></div>}
      {error && !confirmationOpen && !actionPrompt && <p role="alert">{error}</p>}
      {notice && <p className="order-save-notice" role="status"><Icon name="check"/>{notice}</p>}
      {loading ? !error && <p>Cargando…</p> : listView ?
        <section className="card">
          {!orders.length && <div className="empty"><h3>Aún no hay órdenes</h3></div>}
          {orders.map(order => <div className="line" key={order.id}>
            <div className="details"><strong>{order.items.map(item => item.quantity + " × " + orderItemName(item)).join(", ")}</strong>
              <small><time dateTime={order.createdAt} title={formatOrderCreationDate(order.createdAt)}>{formatOrderCreationTime(order.createdAt, now)}</time></small></div>
            <strong>{money(total(order.items))}</strong>
            <Link aria-label="Editar orden" href={"/order?id=" + order.id}><Icon name="edit"/></Link>
            <button aria-label="Eliminar orden" disabled={busy} onClick={() => { setError(""); setActionPrompt({ type: "delete", order }); }}><Icon name="trash"/></button>
          </div>)}
        </section> : reviewing ?
        <OrderSummary items={items} lastAddedItemId={checkout.lastAddedItemId} busy={busy} editable={step === 2} editing={!!id} adjust={adjust}
          remove={itemId => dispatch({ type: "remove", id: itemId })} confirm={requestConfirmation}/> :
        <div className="checkout-workspace">
          <section className="checkout-product-panel" aria-label="Zona de productos">
            <section className="product-section cycle-picker" aria-label="Seleccionar producto">
            {products.length ? <CategoryTabs categories={categories} activeCategory={activeCategory} select={group => dispatch({ type: "category", category: group })}>
              {group => <div className="product-grid">
              {products.filter(product => productCategory(product) === group).map(product => <ProductTile key={product.id} product={product} items={items} busy={busy || confirmationOpen}
                choose={() => chooseProduct(product)}/>)}
            </div>}
            </CategoryTabs> : <div className="card empty"><p>Aún no hay productos.</p><Link href="/items">Crear productos</Link></div>}
          </section>
          </section>
          <CheckoutTotal items={items} disabled={busy || step !== 2} review={openReview}/>
        </div>}
    </main>
    {variantProduct && <VariantPicker product={variantProduct} items={items} busy={busy || confirmationOpen} close={() => dispatch({ type: "backFromVariant" })} choose={variant => add(variantProduct, variant)}/>}
    {actionPrompt && <ActionConfirmPrompt
      title={actionPrompt.type === "cancel" ? (id ? "¿Cancelar edición?" : "¿Cancelar orden?") : "¿Eliminar orden?"}
      description={actionPrompt.type === "cancel" ? (id ? "Se perderán los cambios sin guardar." : "Se descartarán los productos de la orden actual.") : "Se eliminará esta orden y todos sus productos."}
      cancelLabel={actionPrompt.type === "cancel" ? "Mantener orden" : "Volver"}
      confirmLabel={actionPrompt.type === "cancel" ? "Sí, cancelar" : "Eliminar"}
      busyLabel="Eliminando..." busy={busy} error={error} cancel={closeActionPrompt}
      confirm={() => actionPrompt.type === "cancel" ? discardOrder() : void persist(actionPrompt.order)}/>}
    {confirmationOpen && <OrderConfirmPrompt items={items} busy={busy} editing={!!id} error={error} cancel={cancelConfirmation} confirm={() => persist()}/>}
  </>;
}
