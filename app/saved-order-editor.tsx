"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { requestCollection } from "./client-api";
import { hasOrderItemChanges, type Order, type OrderItem } from "./models";
import { formatOrderCreationDate, formatOrderCreationTime } from "./order-date";
import InlineOrderEditor from "./inline-order-editor";

type EditorProps = {
  order: Order;
  busy: boolean;
  hasChanges: boolean;
  error: string;
  changeItems: (update: (items: OrderItem[]) => OrderItem[]) => void;
  cancel: () => void;
  confirm: () => void;
};

export function SavedOrderEditorView(props: EditorProps) {
  const { order } = props;
  return <main className="locked-order-editor-page">
    <header className="locked-order-heading">
      <div className="locked-order-identity">
        <h1>Orden #{order.number}</h1>
        {order.tableNumber !== undefined && <span>Mesa {order.tableNumber}</span>}
      </div>
      <time dateTime={order.createdAt} title={formatOrderCreationDate(order.createdAt)}>{formatOrderCreationTime(order.createdAt)}</time>
    </header>
    <InlineOrderEditor {...props}/>
  </main>;
}

export default function SavedOrderEditor({ id }: { id: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [originalItems, setOriginalItems] = useState<OrderItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    requestCollection<Order>("orders").then(orders => {
      if (!active) return;
      const existing = orders.find(entry => entry.id === id);
      if (existing) {
        setOriginalItems(existing.items.map(item => ({ ...item })));
        setOrder({ ...existing, items: existing.items.map(item => ({ ...item })) });
      }
      else setError("Orden no encontrada.");
    }).catch(() => { if (active) setError("No se pudo cargar la orden."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  function cancel() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    router.replace("/history");
  }

  function changeItems(update: (items: OrderItem[]) => OrderItem[]) {
    if (saving.current) return;
    setOrder(current => current ? { ...current, items: update(current.items) } : null);
    setError("");
  }

  const hasChanges = !!order && !!originalItems && hasOrderItemChanges(originalItems, order.items);

  async function confirm() {
    if (!order || !hasChanges || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const list = await requestCollection<Order>("orders", "PUT", { id: order.id, items: order.items, tableNumber: order.tableNumber });
      if (!list.some(entry => entry.id === order.id)) throw new Error("Saved order not returned");
      router.replace("/history");
    } catch {
      setError("No se pudieron guardar los cambios. Intenta nuevamente.");
      saving.current = false;
      setBusy(false);
    }
  }

  if (!order) return <main className="locked-order-editor-page locked-order-status">
    {loading ? <p role="status">Cargando orden…</p> : <p role="alert">{error}</p>}
    <button type="button" className="secondary-action" disabled={busy} onClick={cancel}>Cancelar</button>
  </main>;

  return <SavedOrderEditorView order={order} busy={busy} hasChanges={hasChanges} error={error} changeItems={changeItems} cancel={cancel} confirm={confirm}/>;
}
