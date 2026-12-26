/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS harness for TypeScript modules. */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");
const test = require("node:test");
const assert = require("node:assert/strict");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText, filename);
const { createOrderStore, orderFilePath } = require("../app/order-store.ts");
const { total } = require("../app/models.ts");

const item = { id: "coffee-line", productId: "cafe", name: "Caf\u00e9", variantId: "leche", variantName: "En leche", quantity: 2, priceCents: 100 };
function request(method, data) {
  return new Request("http://localhost/api/orders", { method, body: JSON.stringify(data) });
}
async function fixture(t) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "punto-sencillo-orders-test-"));
  const file = path.join(dir, "orders.json");
  t.after(async () => { await fsp.rm(file, { force: true }); await fsp.rmdir(dir); });
  return { file, store: createOrderStore(file) };
}

test("environment selects local, temporary Vercel, or explicitly configured JSON", () => {
  const cwd = process.cwd();
  assert.equal(orderFilePath({}, cwd), path.join(cwd, "orders.json"));
  assert.equal(orderFilePath({ VERCEL: "1" }, cwd), path.join(os.tmpdir(), "punto-sencillo", "orders.json"));
  assert.equal(orderFilePath({ VERCEL: "1", ORDERS_FILE: "test.json" }, cwd), path.join(cwd, "test.json"));
});

test("create writes the full order, history reads disk, and retry does not duplicate", async t => {
  const { file, store } = await fixture(t);
  assert.deepEqual(await (await store.get()).json(), []);
  const id = crypto.randomUUID();
  const response = await store.mutate(request("POST", { tableNumber: 2, id, items: [item] }));
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const saved = await response.json();
  assert.equal(saved[0].id, id);
  assert.equal(saved[0].number, 1);
  assert.equal(saved[0].tableNumber, 2);
  assert.ok(Number.isFinite(Date.parse(saved[0].createdAt)));
  assert.deepEqual(saved[0].items, [item]);
  assert.deepEqual(JSON.parse(await fsp.readFile(file, "utf8")), { lastOrderNumber: 1, orders: saved });
  const history = await createOrderStore(file).get();
  assert.deepEqual(await history.json(), saved);
  assert.equal(history.headers.get("cache-control"), "no-store");
  const retry = await store.mutate(request("POST", { tableNumber: 2, id, items: [item] }));
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), saved);
  const conflict = await store.mutate(request("POST", { tableNumber: 2, id, items: [{ ...item, quantity: 3 }] }));
  assert.equal(conflict.status, 409);
  assert.deepEqual(JSON.parse(await fsp.readFile(file, "utf8")), { lastOrderNumber: 1, orders: saved });
});

test("crossed-out products survive disk reads and can be restored, even when all items are crossed out", async t => {
  const { file, store } = await fixture(t);
  const id = crypto.randomUUID();
  const created = await (await store.mutate(request("POST", { id, tableNumber: 2, items: [item] }))).json();
  const crossed = { ...item, crossedOut: true };
  const update = await store.mutate(request("PUT", { id, tableNumber: 2, items: [crossed] }));
  assert.equal(update.status, 200);
  const [saved] = await (await createOrderStore(file).get()).json();
  assert.deepEqual(saved.items, [crossed]);
  assert.equal(saved.number, created[0].number);
  assert.equal(saved.createdAt, created[0].createdAt);
  assert.equal(total(saved.items), 0);
  assert.equal((await store.mutate(request("PUT", { id, tableNumber: 2, items: [{ ...item, crossedOut: "true" }] }))).status, 400);
  const restored = await store.mutate(request("PUT", { id, tableNumber: 2, items: [{ ...item, crossedOut: false }] }));
  assert.equal(restored.status, 200);
  assert.equal(total((await restored.json())[0].items), 200);
});

test("concurrent creations and editing preserve the saved history and deletion is rejected", async t => {
  const { store, file } = await fixture(t);
  const ids = Array.from({ length: 8 }, () => crypto.randomUUID());
  const responses = await Promise.all(ids.map(id => store.mutate(request("POST", { tableNumber: 2, id, items: [item] }))));
  assert.ok(responses.every(response => response.status === 201));
  const original = await (await store.get()).json();
  assert.equal(original.length, ids.length);
  assert.deepEqual(original.map(order => order.number), [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(new Set(original.map(order => order.id)), new Set(ids));
  const newItem = { ...item, id: "new-coffee-line", quantity: 3 };
  assert.equal((await store.mutate(request("PUT", { tableNumber: 3, id: ids[0], items: [item, { ...newItem, crossedOut: true }] }))).status, 409);
  assert.equal((await store.mutate(request("PUT", { tableNumber: 3, id: ids[0], items: [{ ...item, quantity: 3 }] }))).status, 409);
  assert.equal((await store.mutate(request("PUT", { tableNumber: 3, id: ids[0], items: [newItem] }))).status, 409);
  const edited = await (await store.mutate(request("PUT", { tableNumber: 3, id: ids[0], items: [item, newItem] }))).json();
  assert.equal(edited.find(order => order.id === ids[0]).createdAt, original.find(order => order.id === ids[0]).createdAt);
  assert.deepEqual(edited.find(order => order.id === ids[0]).items, [item, newItem]);
  assert.equal((await store.mutate(request("PUT", { tableNumber: 3, id: ids[0], items: [item, { ...newItem, quantity: 4 }] }))).status, 409);
  assert.equal(edited.find(order => order.id === ids[0]).number, 1);
  assert.equal(edited.find(order => order.id === ids[0]).tableNumber, 3);
  const rejected = await store.mutate(request("DELETE", { id: ids[1] }));
  assert.equal(rejected.status, 405);
  assert.deepEqual(await (await store.get()).json(), edited);
  assert.deepEqual(JSON.parse(await fsp.readFile(file, "utf8")), { lastOrderNumber: 8, orders: edited });
});

test("empty requests are rejected and a malformed file is not overwritten", async t => {
  const { store, file } = await fixture(t);
  assert.equal((await store.mutate(request("POST", { tableNumber: 2, items: [] }))).status, 400);
  await fsp.writeFile(file, "not valid JSON", "utf8");
  assert.equal((await store.get()).status, 503);
  assert.equal((await store.mutate(request("POST", { tableNumber: 2, items: [item] }))).status, 503);
  assert.equal(await fsp.readFile(file, "utf8"), "not valid JSON");
});


test("preview numbering does not consume numbers and conflicts require reconfirmation", async t => {
  const { store, file } = await fixture(t);
  const id = crypto.randomUUID();
  const preview = uuid => new Request("http://localhost/api/orders?number=" + uuid);
  assert.deepEqual(await (await store.get(preview(id))).json(), { number: 1 });
  assert.deepEqual(await (await store.get(preview(id))).json(), { number: 1 });
  const first = crypto.randomUUID();
  assert.equal((await store.mutate(request("POST", { tableNumber: 2, id: first, items: [item], expectedNumber: 1 }))).status, 201);
  const conflict = await store.mutate(request("POST", { tableNumber: 2, id, items: [item], expectedNumber: 1 }));
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).nextOrderNumber, 2);
  const created = await store.mutate(request("POST", { tableNumber: 2, id, items: [item], expectedNumber: 2 }));
  assert.equal((await created.json())[0].number, 2);
  assert.deepEqual(await (await store.get(preview(id))).json(), { number: 2 });
  assert.equal((await store.mutate(request("DELETE", { id }))).status, 405);
  const restarted = createOrderStore(file);
  const next = crypto.randomUUID();
  assert.deepEqual(await (await restarted.get(preview(next))).json(), { number: 3 });
  assert.equal((await (await restarted.mutate(request("POST", { tableNumber: 2, id: next, items: [item], expectedNumber: 3 }))).json())[0].number, 3);
});

test("legacy orders are numbered from oldest to newest and kept on disk", async t => {
  const { store, file } = await fixture(t);
  const legacy = [
    { id: "newer", createdAt: "2026-01-02T00:00:00Z", items: [item] },
    { id: "older", createdAt: "2026-01-01T00:00:00Z", items: [item] },
  ];
  await fsp.writeFile(file, JSON.stringify(legacy));
  const history = await (await store.get()).json();
  assert.deepEqual(history.map(order => [order.id, order.number]), [["newer", 2], ["older", 1]]);
  const created = await (await store.mutate(request("POST", { tableNumber: 2, items: [item], expectedNumber: 3 }))).json();
  assert.deepEqual(created.map(order => order.number), [3, 2, 1]);
  assert.equal(JSON.parse(await fsp.readFile(file, "utf8")).lastOrderNumber, 3);
});

test("a table from 1 to 4 is required and retries cannot change the saved table", async t => {
  const { store } = await fixture(t);
  for (const tableNumber of [undefined, null, 0, 5, "2", 2.5]) {
    assert.equal((await store.mutate(request("POST", { items: [item], tableNumber }))).status, 400);
  }
  const id = crypto.randomUUID();
  const created = await store.mutate(request("POST", { id, items: [item], tableNumber: 4 }));
  assert.equal(created.status, 201);
  assert.equal((await created.json())[0].tableNumber, 4);
  assert.equal((await store.mutate(request("POST", { id, items: [item], tableNumber: 1 }))).status, 409);
  assert.equal((await (await store.get()).json())[0].tableNumber, 4);
});
