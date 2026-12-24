export type Item = { id: string; name: string; priceCents: number };
// Orders retain a snapshot of the product's name and price.
export type OrderItem = Item & { quantity: number };
export type Order = { id: string; createdAt: string; items: OrderItem[] };

export function total(items: OrderItem[]) {
  return items.reduce((sum, item) => sum + item.quantity * item.priceCents, 0);
}

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function validProduct(item: Item) {
  return !!item && typeof item.id === "string" && item.id.length > 0 && item.id.length <= 64 &&
    typeof item.name === "string" && item.name.trim().length > 0 && item.name.length <= 80 &&
    Number.isInteger(item.priceCents) && item.priceCents > 0 && item.priceCents <= 99999999;
}

export function validItem(item: OrderItem) {
  return validProduct(item) && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 9999;
}
