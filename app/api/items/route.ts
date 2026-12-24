import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { type Item, validProduct } from "@/app/models";

const file = path.join(process.cwd(), "items.json");
async function readItems(): Promise<Item[]> {
  return JSON.parse(await readFile(file, "utf8"));
}

export async function GET() {
  return Response.json(await readItems(), { headers: { "Cache-Control": "no-store" } });
}

let queue = Promise.resolve();
function mutate(request: Request) {
  const operation = queue.then(async () => {
    const data = await request.json().catch(() => null);
    const creating = request.method === "POST";
    const deleting = request.method === "DELETE";
    if (!data || (!creating && typeof data.id !== "string")) {
      return new Response(null, { status: 400 });
    }
    const items = await readItems();
    const index = items.findIndex(item => item.id === data.id);
    if (!creating && index < 0) return new Response(null, { status: 404 });

    if (deleting) {
      items.splice(index, 1);
    } else {
      const item: Item = {
        id: creating ? crypto.randomUUID() : items[index].id,
        name: typeof data.name === "string" ? data.name.trim() : "",
        priceCents: data.priceCents,
        variantLabel: data.variantLabel ?? (creating ? undefined : items[index].variantLabel),
        variants: data.variants ?? (creating ? undefined : items[index].variants),
        category: typeof data.category === "string" ? data.category.trim() || "Otros" : data.category === undefined ? (creating ? "Otros" : items[index].category) : data.category,
      };
      if (!validProduct(item)) return new Response(null, { status: 400 });
      if (item.variants?.length) {
        item.variants = item.variants.map(({ id, name, priceCents }) => ({ id, name: name.trim(), priceCents }));
        item.priceCents = Math.min(...item.variants.map(variant => variant.priceCents));
      }
      if (creating) items.push(item);
      else items[index] = item;
    }
    const temp = file + "." + crypto.randomUUID() + ".tmp";
    await writeFile(temp, JSON.stringify(items, null, 2) + "\n");
    await rename(temp, file);
    return Response.json(items, { status: creating ? 201 : 200 });
  });
  queue = operation.then(() => {}, () => {});
  return operation;
}

export { mutate as POST, mutate as PUT, mutate as DELETE };
