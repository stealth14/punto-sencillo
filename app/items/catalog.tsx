"use client";

import { useEffect, useState, type FormEvent } from "react";
import Header from "../header";
import AppShell from "../app-shell";
import ActionConfirmPrompt from "../action-confirm-prompt";
import { Icon } from "../icons";
import { type Item, validProduct, productCategory, productPrice, money } from "../models";
import { requestCollection } from "../client-api";

type VariantDraft = { id: string; name: string; price: string };
const validPriceInput = (value: string) => /^\d{1,6}([.,]\d{1,2})?$/.test(value);
const priceCents = (value: string) => Math.round(Number(value.replace(",", ".")) * 100);

export default function Catalog() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<Item | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("Otros");
  const [variantLabel, setVariantLabel] = useState("Opción");
  const [variants, setVariants] = useState<VariantDraft[]>([]);

  useEffect(() => {
    let active = true;
    requestCollection<Item>("items")
      .then(list => { if (active) { setItems(list); setLoading(false); } })
      .catch(() => { if (active) setError("No se pudo cargar el catálogo."); });
    return () => { active = false; };
  }, []);

  function reset() {
    setEditing(""); setName(""); setPrice(""); setCategory("Otros"); setVariantLabel("Opción"); setVariants([]); setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const options = variants.map(variant => ({ id: variant.id, name: variant.name.trim(), priceCents: priceCents(variant.price) }));
    const product: Item = {
      id: editing || "new", name: name.trim(), category: category.trim() || "Otros",
      priceCents: options.length ? Math.min(...options.map(option => option.priceCents)) : priceCents(price),
      variantLabel: variantLabel.trim() || "Opción", variants: options,
    };
    if (!validProduct(product) || (options.length ? variants.some(option => !validPriceInput(option.price)) : !validPriceInput(price))) {
      setError("Ingresa nombres únicos y precios válidos mayores a cero."); return;
    }
    setBusy(true); setError("");
    try {
      setItems(await requestCollection<Item>("items", editing ? "PUT" : "POST", product));
      reset();
    } catch { setError("No se pudo guardar el producto."); }
    finally { setBusy(false); }
  }

  async function remove(item: Item) {
    if (busy || pendingRemoval?.id !== item.id) return;
    setBusy(true); setError("");
    try {
      setItems(await requestCollection<Item>("items", "DELETE", { id: item.id }));
      if (editing === item.id) reset();
      setPendingRemoval(null);
    } catch { setError("No se pudo eliminar el producto."); }
    finally { setBusy(false); }
  }

  return <>
    <AppShell header={<Header active="items"/>}>
    <main>
      <div className="heading"><h1>Productos</h1></div>
      {error && !pendingRemoval && <p role="alert">{error}</p>}
      <div className="catalog-columns">
        <section className="card">
          <h2><span><Icon name={editing ? "edit" : "plus"}/></span>{editing ? "Editar producto" : "Nuevo producto"}</h2>
          <form onSubmit={submit}>
            <label htmlFor="product-name">Nombre</label>
            <input id="product-name" maxLength={80} required placeholder="Ej. Café" value={name} onChange={e => setName(e.target.value)}/>
            <label className="price-label" htmlFor="product-category">Categoría</label>
            <input id="product-category" list="product-categories" maxLength={60} value={category} onChange={e => setCategory(e.target.value)}/>
            <datalist id="product-categories">{[...new Set(["Desayunos", "Secos", "Extras", "Bebidas", "Almuerzos", "Otros", ...items.map(productCategory)])].map(value => <option key={value} value={value}/>)}</datalist>
            {!variants.length && <>
              <label className="price-label" htmlFor="product-price">Precio unitario</label>
              <div className="price"><span>$</span><input id="product-price" inputMode="decimal" required placeholder="0.00" value={price} onChange={e => setPrice(e.target.value)}/></div>
            </>}
            <div className="variant-editor">
              <div className="variant-editor-heading">
                <strong>Variantes</strong>
                <button type="button" className="variant-add" disabled={busy || variants.length >= 100} onClick={() => setVariants(current => [...current, { id: crypto.randomUUID(), name: "", price: current[0]?.price || price }])}><Icon name="plus"/>Añadir</button>
              </div>
              {!!variants.length && <>
                <label htmlFor="variant-label">Tipo de variante</label>
                <input id="variant-label" maxLength={60} placeholder="Ej. Relleno" value={variantLabel} onChange={e => setVariantLabel(e.target.value)}/>
                {variants.map((variant, index) => <div className="variant-edit-row" key={variant.id}>
                  <div><label htmlFor={"variant-name-" + variant.id}>Opción {index + 1}</label><input id={"variant-name-" + variant.id} required maxLength={80} placeholder="Ej. Queso" value={variant.name} onChange={e => setVariants(current => current.map(v => v.id === variant.id ? {...v, name: e.target.value} : v))}/></div>
                  <div><label htmlFor={"variant-price-" + variant.id}>Precio</label><div className="price"><span>$</span><input id={"variant-price-" + variant.id} required inputMode="decimal" placeholder="0.00" value={variant.price} onChange={e => setVariants(current => current.map(v => v.id === variant.id ? {...v, price: e.target.value} : v))}/></div></div>
                  <button type="button" aria-label={"Quitar variante " + (variant.name || index + 1)} onClick={() => setVariants(current => current.filter(v => v.id !== variant.id))}><Icon name="trash"/></button>
                </div>)}
              </>}
            </div>
            <button className="primary" disabled={busy || loading}><Icon name={editing ? "check" : "plus"}/>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Crear producto"}</button>
            {editing && <button type="button" className="cancel" disabled={busy} onClick={reset}>Cancelar edición</button>}
          </form>
        </section>
        <section className="card">
          <h2>Catálogo<b>{items.length}</b></h2>
          {loading ? <p className="empty">{error ? "Catálogo no disponible" : "Cargando…"}</p> : !items.length ? <p className="empty">Aún no hay productos.</p> : items.map((item, index) =>
            <div className="line catalog-row" key={item.id}>
              <div className={"product-swatch tone-" + (index % 4)}><Icon name="box"/></div>
              <div className="details"><strong>{item.name}</strong><small>{productCategory(item)}{item.variants?.length ? " · " + item.variants.map(variant => variant.name + " " + money(variant.priceCents)).join(" / ") : ""}</small></div>
              <strong>{productPrice(item)}</strong>
              <button aria-label={"Editar " + item.name} disabled={busy} onClick={() => {
                setEditing(item.id); setName(item.name); setCategory(productCategory(item)); setPrice((item.priceCents / 100).toFixed(2)); setVariantLabel(item.variantLabel || "Opción"); setVariants((item.variants || []).map(variant => ({ id: variant.id, name: variant.name, price: (variant.priceCents / 100).toFixed(2) }))); setError("");
                document.getElementById("product-name")?.focus();
              }}><Icon name="edit"/></button>
              <button aria-label={"Eliminar " + item.name} disabled={busy} onClick={() => { setError(""); setPendingRemoval(item); }}><Icon name="trash"/></button>
            </div>)}
        </section>
      </div>
    </main>
    </AppShell>
    {pendingRemoval && <ActionConfirmPrompt title={<>¿Eliminar <strong className="action-product-name">{pendingRemoval.name}</strong> del catálogo?</>}
      confirmLabel="Eliminar" busyLabel="Eliminando..." busy={busy} error={error}
      cancel={() => { if (!busy) { setPendingRemoval(null); setError(""); } }}
      confirm={() => void remove(pendingRemoval)}/>}
  </>;
}
