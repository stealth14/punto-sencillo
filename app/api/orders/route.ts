import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { type Order, validItem } from "@/app/models";

const file = path.join(process.cwd(), "orders.json");

async function readOrders(): Promise<Order[]> {
  return JSON.parse(await readFile(file, "utf8"));
}

export async function GET() {
  return Response.json(await readOrders(), { headers: { "Cache-Control": "no-store" } });
}

// Serialize local writes and replace the file only once the new contents are complete.
let queue = Promise.resolve();
function mutate(request: Request) {
  const operation = queue.then(async () => {
    const data = await request.json().catch(() => null);
    const creating = request.method === "POST";
    const deleting = request.method === "DELETE";
    if (!data || (!creating && typeof data.id !== "string")) {
      return new Response(null, { status: 400 });
    }
    const orders = await readOrders();
    const index = orders.findIndex(order => order.id === data.id);
    if (!creating && index < 0) return new Response(null, { status: 404 });

    if (deleting) {
      orders.splice(index, 1);
    } else {
      const items: Order["items"] = data.items;
      if (!Array.isArray(items) || !items.length || items.length > 1000 ||
          !items.every(validItem) || new Set(items.map(item => item.id)).size !== items.length) {
        return new Response(null, { status: 400 });
      }
      const order: Order = {
        id: creating ? crypto.randomUUID() : orders[index].id,
        createdAt: creating ? new Date().toISOString() : orders[index].createdAt,
        items: items.map(({ id, name, quantity, priceCents, productId, variantId, variantName }) => ({ id, name: name.trim(), quantity, priceCents, productId, variantId, variantName: variantName?.trim() })),
      };
      if (creating) orders.unshift(order);
      else orders[index] = order;
    }
    const temp = file + "." + crypto.randomUUID() + ".tmp";
    await writeFile(temp, JSON.stringify(orders, null, 2) + "\n");
    await rename(temp, file);
    return Response.json(orders, { status: creating ? 201 : 200 });
  });
  queue = operation.then(() => {}, () => {});
  return operation;
}

export { mutate as POST, mutate as PUT, mutate as DELETE };
