/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness. */
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");

const manifestModule = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(join(__dirname, "../app/manifest.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: manifestModule.exports });
const manifest = manifestModule.exports.default();

test("standalone app manifest launches saved orders and includes Android install icons", () => {
  assert.equal(manifest.start_url, "/history");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) {
    const png = readFileSync(join(__dirname, "../public", icon.src));
    const [width, height] = icon.sizes.split("x").map(Number);
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
  assert.ok(manifest.icons.some(icon => icon.sizes === "192x192" && icon.purpose === "any"));
  assert.ok(manifest.icons.some(icon => icon.sizes === "512x512" && icon.purpose === "any"));
  assert.ok(manifest.icons.some(icon => icon.purpose === "maskable"));
  const apple = readFileSync(join(__dirname, "../public/icons/apple-touch-icon.png"));
  assert.equal(apple.readUInt32BE(16), 180);
  assert.equal(apple.readUInt32BE(20), 180);
});

function worker(fetch) {
  const handlers = {};
  const self = {
    location: { origin: "https://pos.example" },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: async () => {},
  };
  runInNewContext(readFileSync(join(__dirname, "../public/sw.js"), "utf8"), {
    self, clients: { claim: async () => {} }, URL, Response, fetch,
  });
  return request => {
    let result;
    handlers.fetch({ request, respondWith: value => { result = value; } });
    return result;
  };
}

test("service worker does not intercept order or catalog API calls or client navigation", () => {
  const fetch = worker(() => { throw new Error("unexpected interception"); });
  for (const request of [
    { url: "https://pos.example/api/orders", method: "POST", mode: "cors" },
    { url: "https://pos.example/api/items", method: "GET", mode: "cors" },
    { url: "https://pos.example/api/orders", method: "GET", mode: "navigate" },
    { url: "https://pos.example/history?_rsc=abc", method: "GET", mode: "cors" },
  ]) assert.equal(fetch(request), undefined);
});

test("navigation is network-first and offline launches show a Spanish error rather than stale data", async () => {
  const response = new Response("online");
  const request = { url: "https://pos.example/history", method: "GET", mode: "navigate" };
  assert.equal(await worker(async () => response)(request), response);
  const offline = await worker(async () => { throw new Error("offline"); })(request);
  assert.equal(offline.status, 503);
  assert.match(await offline.text(), /Sin conexión/);
  assert.equal(offline.headers.get("cache-control"), "no-store");
});
