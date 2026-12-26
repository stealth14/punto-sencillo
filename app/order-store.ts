import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Order, type OrderItem, validItem, validTableNumber } from "./models";

export function orderFilePath(env = process.env, cwd = process.cwd()) {
  if (env.ORDERS_FILE) return path.resolve(cwd, env.ORDERS_FILE);
  return env.VERCEL === "1"
    ? path.join(tmpdir(), "punto-sencillo", "orders.json")
    : path.join(cwd, "orders.json");
}

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

function validOrderItems(items: unknown): items is OrderItem[] {
  return Array.isArray(items) && items.length > 0 && items.length <= 1000 &&
    items.every(validItem) && new Set(items.map(item => item.id)).size === items.length;
}

function normalizeItems(items: OrderItem[]): OrderItem[] {
  return items.map(({ id, name, quantity, priceCents, productId, variantId, variantName, crossedOut }) => ({
    id, name: name.trim(), quantity, priceCents, productId, variantId, variantName: variantName?.trim(),
    ...(crossedOut === undefined ? {} : { crossedOut }),
  }));
}

const noCache = { "Cache-Control": "no-store" };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: noCache });
const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function createOrderStore(file: string) {
  // Keep all operations on this file ordered in this server instance.
  let queue = Promise.resolve();
  function serialize(operation: () => Promise<Response>) {
    const result = queue.then(operation).catch(error => {
      console.error("Order storage operation failed", error);
      return json({ error: "No se pudo acceder al archivo de órdenes." }, 503);
    });
    queue = result.then(() => {}, () => {});
    return result;
  }

  async function readOrders(): Promise<{ lastOrderNumber: number; orders: Order[] }> {
    let raw: string;
    try {
      raw = await readFile(file, "utf8");
    } catch (error) {
      if (isMissing(error)) return { lastOrderNumber: 0, orders: [] };
      throw error;
    }
    const rawData = JSON.parse(raw.replace(/^\uFEFF/, ""));
    const legacy = Array.isArray(rawData);
    const orders = legacy ? rawData : rawData?.orders;
    if (!Array.isArray(orders) || !orders.every(order => order &&
      typeof order.id === "string" && typeof order.createdAt === "string" && validOrderItems(order.items) &&
      (order.tableNumber === undefined || validTableNumber(order.tableNumber)))) {
      throw new Error("Invalid order file. Refusing to overwrite it.");
    }
    // Legacy arrays were stored newest first. Assign their original chronological sequence.
    const numbered = legacy ? orders.map((order, index) => ({ ...order, number: orders.length - index })) : orders;
    const lastOrderNumber = legacy ? orders.length : rawData.lastOrderNumber;
    if (!Number.isSafeInteger(lastOrderNumber) || lastOrderNumber < 0 ||
        !numbered.every(order => Number.isSafeInteger(order.number) && order.number > 0 && order.number <= lastOrderNumber) ||
        new Set(numbered.map(order => order.number)).size !== numbered.length) {
      throw new Error("Invalid order numbering. Refusing to overwrite it.");
    }
    return { lastOrderNumber, orders: numbered };
  }

  async function writeOrders(data: { lastOrderNumber: number; orders: Order[] }) {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = file + "." + crypto.randomUUID() + ".tmp";
    try {
      await writeFile(temp, JSON.stringify(data, null, 2) + "\n", { flag: "wx", encoding: "utf8" });
      await rename(temp, file);
    } finally {
      await rm(temp, { force: true }).catch(() => {});
    }
  }

  function get(request?: Request) {
    return serialize(async () => {
      const { lastOrderNumber, orders } = await readOrders();
      const params = request ? new URL(request.url).searchParams : undefined;
      if (params?.has("number")) {
        const existing = orders.find(order => order.id === params.get("number"));
        return json({ number: existing?.number ?? lastOrderNumber + 1 });
      }
      return json(orders);
    });
  }

  function mutate(request: Request) {
    return serialize(async () => {
      if (request.method !== "POST" && request.method !== "PUT") {
        return json({ error: "Operación no permitida." }, 405);
      }
      const data = await request.json().catch(() => null);
      const creating = request.method === "POST";
      if (!data || (!creating && typeof data.id !== "string") ||
          (creating && data.id !== undefined && !isUuid(data.id))) {
        return json({ error: "Orden inválida." }, 400);
      }
      const { orders, lastOrderNumber } = await readOrders();
      const id = creating ? data.id ?? crypto.randomUUID() : data.id;
      const index = orders.findIndex(order => order.id === id);
      if (!creating && index < 0) return json({ error: "Orden no encontrada." }, 404);

      if (!validOrderItems(data.items)) return json({ error: "Productos inválidos." }, 400);
      // Legacy orders without a table may still be edited without assigning one.
      if (!validTableNumber(data.tableNumber) && (creating || data.tableNumber !== undefined || orders[index].tableNumber !== undefined)) return json({ error: "Selecciona una mesa del 1 al 4." }, 400);
      const items = normalizeItems(data.items);
      if (!creating) {
        const updatedItems = new Map(items.map(item => [item.id, item]));
        const savedItemIds = new Set(orders[index].items.map(item => item.id));
        if (orders[index].items.some(item => updatedItems.get(item.id)?.quantity !== item.quantity)) {
          return json({ error: "No se pueden cambiar las cantidades ni quitar productos guardados. Puedes tacharlos." }, 409);
        }
        if (items.some(item => item.crossedOut && !savedItemIds.has(item.id))) {
          return json({ error: "Solo se pueden tachar productos guardados." }, 409);
        }
      }
      if (creating && index >= 0) {
        // Retrying an acknowledged or interrupted POST must not create another sale.
        return orders[index].tableNumber === data.tableNumber && JSON.stringify(normalizeItems(orders[index].items)) === JSON.stringify(items)
          ? json(orders)
          : json({ error: "Esta orden ya fue registrada con otros productos." }, 409);
      }
      if (creating && data.expectedNumber !== undefined && data.expectedNumber !== lastOrderNumber + 1) {
        return json({ error: "El número de orden cambió. Confirma nuevamente.", nextOrderNumber: lastOrderNumber + 1 }, 409);
      }
      const order: Order = {
        id,
        number: creating ? lastOrderNumber + 1 : orders[index].number,
        createdAt: creating ? new Date().toISOString() : orders[index].createdAt,
        items,
        tableNumber: data.tableNumber,
      };
      if (creating) orders.unshift(order);
      else orders[index] = order;
      await writeOrders({ orders, lastOrderNumber: creating ? lastOrderNumber + 1 : lastOrderNumber });
      return json(orders, creating ? 201 : 200);
    });
  }

  return { get, mutate };
}
