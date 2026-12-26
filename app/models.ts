export type ItemVariant = { id: string; name: string; priceCents: number };
export type Item = {
  id: string;
  name: string;
  priceCents: number;
  category?: string;
  variantLabel?: string;
  variants?: ItemVariant[];
};

// Order lines retain the exact selected variant and price, even after catalog changes.
export type OrderItem = Omit<Item, "variants" | "variantLabel"> & {
  quantity: number;
  productId?: string;
  variantId?: string;
  variantName?: string;
  crossedOut?: boolean;
};
export const TABLE_NUMBERS = [1, 2, 3, 4] as const;
export type TableNumber = (typeof TABLE_NUMBERS)[number];
export function validTableNumber(value: unknown): value is TableNumber {
  return TABLE_NUMBERS.some(number => number === value);
}
export type Order = { id: string; number: number; createdAt: string; items: OrderItem[]; tableNumber?: TableNumber };

export function productCategory(item: Item) {
  return item.category || "Otros";
}

export function total(items: OrderItem[]) {
  return items.reduce((sum, item) => sum + (item.crossedOut ? 0 : item.quantity * item.priceCents), 0);
}

export function hasOrderItemChanges(original: OrderItem[], draft: OrderItem[]) {
  if (original.length !== draft.length) return true;
  const originalById = new Map(original.map(item => [item.id, item]));
  return draft.some(item => {
    const saved = originalById.get(item.id);
    return !saved || saved.quantity !== item.quantity || !!saved.crossedOut !== !!item.crossedOut;
  });
}

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function productPrice(item: Item) {
  const prices = item.variants?.length ? item.variants.map(variant => variant.priceCents) : [item.priceCents];
  const low = Math.min(...prices), high = Math.max(...prices);
  return low === high ? money(low) : money(low) + " – " + money(high);
}

export function orderItemName(item: OrderItem) {
  return item.variantName ? item.name + " · " + item.variantName : item.name;
}

export function matchesProduct(item: OrderItem, product: Item, variant?: ItemVariant) {
  return !item.crossedOut && (item.productId ?? item.id) === product.id && item.variantId === variant?.id;
}

export function addOrderItem(current: OrderItem[], product: Item, variant?: ItemVariant, lineId = crypto.randomUUID(), lockedItemIds?: ReadonlySet<string>): OrderItem[] {
  if (product.variants?.length && !variant) return current;
  const existing = current.find(item => !lockedItemIds?.has(item.id) && matchesProduct(item, product, variant));
  if (existing) return current.map(item => item.id === existing.id
    ? { ...item, quantity: Math.min(9999, item.quantity + 1) } : item);
  if (current.length >= 1000) return current;
  const line: OrderItem = {
    id: lineId, productId: product.id, name: product.name,
    priceCents: variant?.priceCents ?? product.priceCents, quantity: 1,
    ...(variant ? { variantId: variant.id, variantName: variant.name } : {}),
  };
  return [...current, line];
}

function validText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= limit;
}

function validPrice(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 99999999;
}

function validBase(item: ItemVariant) {
  return !!item && validText(item.id, 64) && validText(item.name, 80) && validPrice(item.priceCents);
}

export function validProduct(item: Item) {
  if (!validBase(item) || (item.category !== undefined && !validText(item.category, 60))) return false;
  if (item.variantLabel !== undefined && !validText(item.variantLabel, 60)) return false;
  if (item.variants === undefined) return true;
  return Array.isArray(item.variants) && item.variants.length <= 100 &&
    item.variants.every(validBase) &&
    new Set(item.variants.map(v => v.id)).size === item.variants.length &&
    new Set(item.variants.map(v => v.name.trim().toLocaleLowerCase("es"))).size === item.variants.length;
}

export function validItem(item: OrderItem) {
  return validBase(item) && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 9999 &&
    (item.crossedOut === undefined || typeof item.crossedOut === "boolean") &&
    (item.productId === undefined || validText(item.productId, 64)) &&
    (item.variantId === undefined
      ? item.variantName === undefined
      : validText(item.productId, 64) && validText(item.variantId, 64) && validText(item.variantName, 80));
}
