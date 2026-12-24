"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { type Item, type OrderItem, type Order, money, total } from "./models";
import { Icon } from "./icons";
import Header from "./header";
import { requestCollection } from "./client-api";

const draftKey = "order-draft";

export default function Register({ view, id }: { view: "new" | "order" | "history"; id?: string }) {
  const router = useRouter();
  const history = view === "history";
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Item[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const itemsRef = useRef<OrderItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (history) {
          const list = await requestCollection<Order>("orders");
          if (active) setOrders(list);
        } else {
          const [catalog, list] = await Promise.all([
            requestCollection<Item>("items"), id ? requestCollection<Order>("orders") : Promise.resolve([]),
          ]);
          if (!active) return;
          setProducts(catalog);
          let current: OrderItem[];
          if (id) {
            const order = list.find(entry => entry.id === id);
            if (!order) throw new Error();
            current = order.items;
          } else {
            current = JSON.parse(sessionStorage.getItem(draftKey) || "[]");
          }
          itemsRef.current = current;
          setItems(current);
        }
        if (active) setLoading(false);
      } catch {
        if (active) setError("No se pudo cargar la información. Vuelve a intentarlo.");
      }
    }
    void load();
    return () => { active = false; };
  }, [history, id, view]);

  function update(change: (current: OrderItem[]) => OrderItem[]) {
    const next = change(itemsRef.current);
    itemsRef.current = next;
    if (!id) sessionStorage.setItem(draftKey, JSON.stringify(next));
    setItems(next);
    setError("");
  }

  function add(product: Item) {
    update(current => {
      const existing = current.find(item => item.id === product.id);
      if (existing) return current.map(item => item.id === product.id ? {...item, quantity: Math.min(9999, item.quantity + 1)} : item);
      return current.length < 1000 ? [...current, {...product, quantity: 1}] : current;
    });
  }

  function adjust(itemId: string, delta: number) {
    update(current => current.map(item => item.id === itemId ? {...item, quantity: Math.min(9999, item.quantity + delta)} : item)
      .filter(item => item.quantity > 0));
  }

  async function persist(remove?: Order) {
    if (remove && !window.confirm("¿Eliminar esta orden y todos sus productos?")) return;
    setBusy(true); setError("");
    try {
      if (remove) {
        setOrders(await requestCollection<Order>("orders", "DELETE", { id: remove.id }));
      } else {
        await requestCollection<Order>("orders", id ? "PUT" : "POST", { id, items: itemsRef.current });
        if (!id) sessionStorage.removeItem(draftKey);
        router.push("/history");
        return;
      }
    } catch {
      setError("No se pudo guardar el cambio. Vuelve a intentarlo.");
    }
    setBusy(false);
  }

  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return <>
    <Header active={history ? "history" : "order"}/>
    <main>
      <div className="heading"><h1>{history ? "Historial de órdenes" : id ? "Editar orden" : "Nueva orden"}</h1></div>
      {error && <p role="alert">{error}</p>}
      {loading ? !error && <p>Cargando…</p> : history ?
        <section className="card">
          {!orders.length && <div className="empty"><h3>Aún no hay órdenes</h3><Link href="/">Crear una orden</Link></div>}
          {orders.map(order => <div className="line" key={order.id}>
            <div className="details"><strong>{order.items.map(item => item.quantity + " × " + item.name).join(", ")}</strong>
              <small>{new Date(order.createdAt).toLocaleString("es-EC")}</small></div>
            <strong>{money(total(order.items))}</strong>
            <Link aria-label="Editar orden" href={"/order?id=" + order.id}><Icon name="edit"/></Link>
            <button aria-label="Eliminar orden" disabled={busy} onClick={() => persist(order)}><Icon name="trash"/></button>
          </div>)}
        </section> :
        <div className="checkout-columns">
          <section className="product-section">
            <h2>Seleccionar productos</h2>
            {products.length ? <div className="product-grid">
              {products.map((product, index) => {
                const selected = items.find(item => item.id === product.id);
                return <button key={product.id} type="button"
                  className={"product-tile tone-" + (index % 4) + (selected ? " selected" : "")}
                  aria-label={"Agregar " + product.name + ", " + money(selected?.priceCents ?? product.priceCents)}
                  disabled={busy || selected?.quantity === 9999 || (!selected && items.length >= 1000)}
                  onClick={() => add(product)}>
                  <div className="tile-top"><Icon name="box"/><span className="tile-count">{selected ? selected.quantity : <Icon name="plus"/>}</span></div>
                  <div className="tile-info"><strong>{selected?.name ?? product.name}</strong><span>{money(selected?.priceCents ?? product.priceCents)}</span></div>
                </button>;
              })}
            </div> : <div className="card empty"><p>Aún no hay productos.</p><Link href="/items">Crear productos</Link></div>}
          </section>
          <section className="card summary checkout-summary">
            <h2><span><Icon name="receipt"/></span>Resumen de orden<b>{count}</b></h2>
            {!items.length ? <div className="empty checkout-empty"><Icon name="bag"/><h3>Tu orden está vacía</h3><p>Toca un producto para comenzar.</p></div> :
              items.map(item => <div className="row" key={item.id}>
                <div className="line">
                  <strong className="details">{item.name}</strong>
                  <button aria-label={"Quitar " + item.name} disabled={busy} onClick={() => update(current => current.filter(row => row.id !== item.id))}><Icon name="trash"/></button>
                </div>
                <div className="line">
                  <div className="tap-counter">
                    <button type="button" aria-label={"Restar " + item.name} disabled={busy} onClick={() => adjust(item.id,-1)}><Icon name="minus"/></button>
                    <strong aria-label={"Cantidad de " + item.name}>{item.quantity}</strong>
                    <button type="button" aria-label={"Sumar " + item.name} disabled={busy || item.quantity >= 9999} onClick={() => adjust(item.id,1)}><Icon name="plus"/></button>
                  </div>
                  <small className="details">× {money(item.priceCents)}</small>
                  <strong>{money(item.quantity * item.priceCents)}</strong>
                </div>
              </div>)}
            <div className="total" aria-live="polite">Total<strong>{money(total(items))}</strong></div>
            <button className="primary" disabled={busy || !items.length} onClick={() => persist()}><Icon name="check"/>{busy ? "Guardando…" : id ? "Guardar cambios" : "Guardar orden"}</button>
            {!!items.length && !id && <button className="cancel" disabled={busy} onClick={() => {
              if (window.confirm("¿Vaciar la orden actual?")) update(() => []);
            }}>Vaciar orden</button>}
          </section>
        </div>}
    </main>
  </>;
}
