"use client";

import { useEffect, useState, type FormEvent } from "react";
import Header from "../header";
import { Icon } from "../icons";
import { type Item, money, validProduct } from "../models";
import { requestCollection } from "../client-api";

export default function Catalog() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  useEffect(() => {
    let active = true;
    requestCollection<Item>("items")
      .then(list => { if (active) { setItems(list); setLoading(false); } })
      .catch(() => { if (active) setError("No se pudo cargar el catálogo."); });
    return () => { active = false; };
  }, []);

  function reset() {
    setEditing(""); setName(""); setPrice(""); setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const product = { id: editing || "new", name: name.trim(), priceCents: Math.round(Number(price.replace(",", ".")) * 100) };
    if (!validProduct(product) || !/^\d{1,6}([.,]\d{1,2})?$/.test(price)) {
      setError("Ingresa un nombre y un precio válido mayor a cero."); return;
    }
    setBusy(true); setError("");
    try {
      setItems(await requestCollection<Item>("items", editing ? "PUT" : "POST", product));
      reset();
    } catch { setError("No se pudo guardar el producto."); }
    finally { setBusy(false); }
  }

  async function remove(item: Item) {
    if (!window.confirm("¿Eliminar " + item.name + " del catálogo?")) return;
    setBusy(true); setError("");
    try {
      setItems(await requestCollection<Item>("items", "DELETE", { id: item.id }));
      if (editing === item.id) reset();
    } catch { setError("No se pudo eliminar el producto."); }
    finally { setBusy(false); }
  }

  return <>
    <Header active="items"/>
    <main>
      <div className="heading"><h1>Productos</h1></div>
      {error && <p role="alert">{error}</p>}
      <div className="catalog-columns">
        <section className="card">
          <h2><span><Icon name={editing ? "edit" : "plus"}/></span>{editing ? "Editar producto" : "Nuevo producto"}</h2>
          <form onSubmit={submit}>
            <label htmlFor="product-name">Nombre</label>
            <input id="product-name" maxLength={80} required placeholder="Ej. Café" value={name} onChange={e => setName(e.target.value)}/>
            <label className="price-label" htmlFor="product-price">Precio unitario</label>
            <div className="price"><span>$</span><input id="product-price" inputMode="decimal" required placeholder="0.00" value={price} onChange={e => setPrice(e.target.value)}/></div>
            <button className="primary" disabled={busy || loading}><Icon name={editing ? "check" : "plus"}/>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Crear producto"}</button>
            {editing && <button type="button" className="cancel" disabled={busy} onClick={reset}>Cancelar edición</button>}
          </form>
        </section>
        <section className="card">
          <h2>Catálogo<b>{items.length}</b></h2>
          {loading ? <p className="empty">{error ? "Catálogo no disponible" : "Cargando…"}</p> : !items.length ? <p className="empty">Aún no hay productos.</p> : items.map((item, index) =>
            <div className="line catalog-row" key={item.id}>
              <div className={"product-swatch tone-" + (index % 4)}><Icon name="box"/></div>
              <strong className="details">{item.name}</strong>
              <strong>{money(item.priceCents)}</strong>
              <button aria-label={"Editar " + item.name} disabled={busy} onClick={() => {
                setEditing(item.id); setName(item.name); setPrice((item.priceCents / 100).toFixed(2)); setError("");
                document.getElementById("product-name")?.focus();
              }}><Icon name="edit"/></button>
              <button aria-label={"Eliminar " + item.name} disabled={busy} onClick={() => remove(item)}><Icon name="trash"/></button>
            </div>)}
        </section>
      </div>
    </main>
  </>;
}
