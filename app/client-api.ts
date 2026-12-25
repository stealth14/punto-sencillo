export class CollectionRequestError extends Error {
  constructor(public status: number, public nextOrderNumber?: number) {
    super("Collection request failed");
  }
}

export async function requestCollection<T>(collection: "items" | "orders", method = "GET", data?: unknown): Promise<T[]> {
  const response = await fetch("/api/" + collection, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), cache: "no-store",
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new CollectionRequestError(response.status, error?.nextOrderNumber);
  }
  return response.json();
}

export async function requestOrderNumber(id: string): Promise<number> {
  const response = await fetch("/api/orders?number=" + encodeURIComponent(id), { cache: "no-store" });
  if (!response.ok) throw new Error("Order number unavailable");
  const { number } = await response.json();
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("Invalid order number");
  return number;
}
