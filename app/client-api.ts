export async function requestCollection<T>(collection: "items" | "orders", method = "GET", data?: unknown): Promise<T[]> {
  const response = await fetch("/api/" + collection, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), cache: "no-store",
  });
  if (!response.ok) throw new Error();
  return response.json();
}
