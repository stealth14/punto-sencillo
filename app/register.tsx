"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef, useReducer } from "react";
import { type Item, type ItemVariant, type OrderItem, type Order, type TableNumber, money, total, productCategory, orderItemName } from "./models";
import { Icon } from "./icons";
import Header from "./header";
import AppShell from "./app-shell";
import VariantPicker from "./variant-picker";
import CategoryTabs from "./category-tabs";
import ProductTile from "./product-tile";
import OrderSummary from "./order-summary";
import CheckoutTotal from "./checkout-total";
import { checkoutReducer, initialCheckout } from "./checkout-state";
import { readReviewDraft, writeReviewDraft, clearReviewDraft, takeReviewDraft } from "./order-draft";
import OrderConfirmPrompt from "./order-confirm-prompt";
import ActionConfirmPrompt from "./action-confirm-prompt";
import { CollectionRequestError, requestCollection, requestOrderNumber } from "./client-api";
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
  const [savedOrder, setSavedOrder] = useState<Order | null>(null);
  const [tableNumber, setTableNumber] = useState<TableNumber | undefined>(undefined);
  const [orderNumber, setOrderNumber] = useState<number | null>(null);
  const [numberLoading, setNumberLoading] = useState(false);
  const [actionPrompt, setActionPrompt] = useState<{ order: Order } | null>(null);
  const pageScrollRef = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const reviewSession = useRef(false);
  const creationId = useRef<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (listView) {
          const list = await requestCollection<Order>("orders");
          if (active) setOrders(list);
        } else if (reviewing) {
          const draft = readReviewDraft(id);
          const existing = id && !draft ? (await requestCollection<Order>("orders")).find(order => order.id === id) : undefined;
          if (!active) return;
          if (id && !draft && !existing) throw new Error("Order not found");
          reviewSession.current = !!draft || !!existing;
          creationId.current = !id ? draft?.creationId : undefined;
          setTableNumber(draft ? draft.tableNumber : existing?.tableNumber);
          dispatch({ type: "load", items: draft?.items ?? existing?.items ?? [], editing: !!id, active: draft?.active ?? !!draft, category: draft?.category });
        } else {
          const [catalog, list] = await Promise.all([
            requestCollection<Item>("items"), id ? requestCollection<Order>("orders") : Promise.resolve([]),
          ]);
          if (!active) return;
          setProducts(catalog);
          let current: OrderItem[] = [];
          let existingTable: TableNumber | undefined;
          if (id) {
            const order = list.find(entry => entry.id === id);
            if (!order) throw new Error();
            current = order.items;
            existingTable = order.tableNumber;
          }
          // Consume the handoff when returning from review; don't keep a resumable pending order.
          const draft = takeReviewDraft(id);
          creationId.current = !id ? draft?.creationId : undefined;
          setTableNumber(draft ? draft.tableNumber : existingTable);
          reviewSession.current = false;
          dispatch({ type: "load", items: draft?.items ?? current, editing: !!id, active: draft?.active ?? !!draft, category: draft?.category,
            notice: "" });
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
    if (reviewing && !loading && reviewSession.current) writeReviewDraft(id, { items, category, active: step === 2, creationId: creationId.current, tableNumber });
  }, [items, category, step, reviewing, loading, id, tableNumber]);

  function openReview() {
    if (saving.current || loading || busy || confirmationOpen || variantProduct || reviewing) return;
    reviewSession.current = true;
    if (!id && step === 2) creationId.current ??= crypto.randomUUID();
    writeReviewDraft(id, { items, category, active: step === 2, creationId: creationId.current, tableNumber });
    router.push("/orders/review" + (id ? "?id=" + encodeURIComponent(id) : ""));
  }

  function backToEditor() {
    if (saving.current || confirmationOpen || savedOrder) return;
    writeReviewDraft(id, { items, category, active: step === 2, creationId: creationId.current, tableNumber });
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
    setTableNumber(undefined);
    creationId.current = undefined;
    reviewSession.current = false;
    clearReviewDraft(id);
    dispatch({ type: "begin" });
    setError("");
  }

  function closeActionPrompt() {
    if (saving.current) return;
    setActionPrompt(null);
    setError("");
  }

  async function requestConfirmation() {
    if (saving.current || savedOrder || numberLoading || !items.length || step !== 2) return;
    setError("");
    setOrderNumber(null);
    setNumberLoading(true);
    dispatch({ type: "requestConfirmation" });
    try {
      const orderId = id ?? (creationId.current ??= crypto.randomUUID());
      setOrderNumber(await requestOrderNumber(orderId));
    } catch {
      setError("No se pudo consultar el número de orden. Cancela e intenta nuevamente.");
    } finally {
      setNumberLoading(false);
    }
  }

  function cancelConfirmation() {
    if (saving.current || numberLoading) return;
    setOrderNumber(null);
    setTableNumber(undefined);
    dispatch({ type: "cancelConfirmation" });
    setError("");
  }

  async function persist(remove?: Order) {
    if (saving.current || savedOrder || (!remove && (step !== 2 || !confirmationOpen || !items.length || numberLoading || orderNumber === null || tableNumber === undefined))) return;
    if (remove && (actionPrompt?.order.id !== remove.id)) return;
    saving.current = true;
    setBusy(true); setError("");
    try {
      if (remove) {
        setOrders(await requestCollection<Order>("orders", "DELETE", { id: remove.id }));
        setActionPrompt(null);
      } else {
        const orderId = id ?? (creationId.current ??= crypto.randomUUID());
        const list = await requestCollection<Order>("orders", id ? "PUT" : "POST", { id: orderId, items, expectedNumber: orderNumber, tableNumber });
        const saved = list.find(order => order.id === orderId);
        if (!saved) throw new Error("Saved order not returned");
        setOrderNumber(null);
        setTableNumber(undefined);
        reviewSession.current = false;
        creationId.current = undefined;
        clearReviewDraft(id);
        setSavedOrder(saved);
        dispatch({ type: "confirmed" });
      }
    } catch (error) {
      if (error instanceof CollectionRequestError && error.status === 409 && error.nextOrderNumber) {
        setOrderNumber(error.nextOrderNumber);
        setError("El número de orden cambió. Confirma nuevamente.");
      } else setError("No se pudo guardar el cambio. Vuelve a intentarlo.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function acknowledgeSavedOrder() {
    if (saving.current || !savedOrder) return;
    setSavedOrder(null);
    if (id) {
      clearReviewDraft();
      router.replace("/orders/review");
    }
    pageScrollRef.current?.scrollTo({ top: 0 });
  }

  const categories = [...new Set(products.map(productCategory))].sort((a, b) => Number(b === "Almuerzos") - Number(a === "Almuerzos"));
  const activeCategory = categories.includes(category) ? category : categories[0];
  return <>
    <AppShell scrollRef={pageScrollRef} header={<Header active={history ? "history" : "order"}
      workflow={history ? undefined : { selected: reviewing ? "summary" : "products", disabled: loading || busy || confirmationOpen || !!savedOrder || !!variantProduct || !!actionPrompt, select: tab => {
        if (tab === "summary" && !reviewing) openReview();
        if (tab === "products" && reviewing) backToEditor();
      } }}/>}>
    <main className={reviewing ? "order-review-main" : !listView ? "checkout-workspace-main" : undefined}>
      {!reviewing && !listView && id && <div className="heading"><h1>Editar orden</h1></div>}
      {error && !confirmationOpen && !actionPrompt && <p role="alert">{error}</p>}
      {notice && <p className="order-save-notice" role="status"><Icon name="check"/>{notice}</p>}
      {loading ? !error && <p>Cargando…</p> : listView ?
        <section className="card">
          {!orders.length && <div className="empty"><h3>Aún no hay órdenes</h3></div>}
          {orders.map(order => <div className="line" key={order.id}>
            <div className="details"><span className="history-order-number">Orden N.º {order.number}{order.tableNumber !== undefined && " · Mesa " + order.tableNumber}</span><strong>{order.items.map(item => item.quantity + " × " + orderItemName(item)).join(", ")}</strong>
              <small><time dateTime={order.createdAt} title={formatOrderCreationDate(order.createdAt)}>{formatOrderCreationTime(order.createdAt, now)}</time></small></div>
            <strong>{money(total(order.items))}</strong>
            <Link aria-label="Editar orden" href={"/order?id=" + order.id}><Icon name="edit"/></Link>
            <button aria-label="Eliminar orden" disabled={busy} onClick={() => { setError(""); setActionPrompt({ order }); }}><Icon name="trash"/></button>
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
          <CheckoutTotal items={items}/>
        </div>}
    </main>
    </AppShell>
    {variantProduct && <VariantPicker product={variantProduct} items={items} busy={busy || confirmationOpen} close={() => dispatch({ type: "backFromVariant" })} choose={variant => add(variantProduct, variant)}/>}
    {actionPrompt && <ActionConfirmPrompt
      title="¿Eliminar orden?"
      description="Se eliminará esta orden y todos sus productos."
      cancelLabel="Volver"
      confirmLabel="Eliminar"
      busyLabel="Eliminando..." busy={busy} error={error} cancel={closeActionPrompt}
      confirm={() => void persist(actionPrompt.order)}/>}
    {(confirmationOpen || savedOrder) && <OrderConfirmPrompt items={items} tableNumber={tableNumber} selectTable={setTableNumber} orderNumber={orderNumber} numberLoading={numberLoading} busy={busy} error={error} savedOrder={savedOrder} acknowledge={acknowledgeSavedOrder} cancel={cancelConfirmation} confirm={() => persist()}/>}
  </>;
}
