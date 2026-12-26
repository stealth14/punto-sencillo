/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness transpiles local TypeScript modules for Node. */
const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function compile(module, path) {
  module._compile(ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, path);
}
require.extensions[".ts"] = compile;
require.extensions[".tsx"] = compile;

const { checkoutReducer: reduce, initialCheckout } = require("../app/checkout-state.ts");
const { readReviewDraft, writeReviewDraft, clearReviewDraft, takeReviewDraft } = require("../app/order-draft.ts");
const { total } = require("../app/models.ts");
const Summary = require("../app/order-summary.tsx").default;
const products = require("../items.json");
const simpleProduct = products.find(product => product.id === "agua-aromatica");
const coffee = products.find(product => product.id === "cafe");
const empanada = products.find(product => product.id === "empanada-de-verde");

function pick(state, product, lineId, variant) {
  if (variant) state = reduce(state, { type: "selectVariant", product });
  return reduce(state, { type: "add", product, variant, lineId });
}

function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
}

function summary(state, editing = false) {
  return renderToStaticMarkup(React.createElement(Summary, {
    items: state.items, busy: false, editable: state.step === 2, editing,
    adjust() {}, remove() {}, toggleCrossout() {}, confirm() {},
  }));
}

test("product cycle, quantities, variants, and confirmation reset", () => {
  let state = reduce(initialCheckout(), { type: "begin" });
  assert.ok(summary(state).includes("$00.00"));
  state = pick(state, simpleProduct, "simpleProduct-1");
  assert.equal(state.picker.type, "products");
  assert.ok(summary(state).includes("$0.50"));
  state = pick(state, empanada, "emp-cheese", empanada.variants[0]);
  const repeatedVariant = reduce(state, { type: "add", product: empanada, variant: empanada.variants[0], lineId: "duplicate" });
  assert.deepEqual(repeatedVariant, state);
  state = pick(state, empanada, "emp-chicken", empanada.variants[1]);
  state = pick(state, simpleProduct, "simpleProduct-2");
  assert.deepEqual(state.items.map(item => item.quantity), [2, 1, 1]);
  assert.equal(total(state.items), 300);
  assert.ok(summary(state).includes("$3.00"));
  state = reduce(state, { type: "adjust", id: "simpleProduct-1", delta: -1 });
  state = reduce(state, { type: "remove", id: "emp-cheese" });
  assert.equal(total(state.items), 150);
  const before = state.items;
  state = reduce(state, { type: "requestConfirmation" });
  assert.ok(state.confirmationOpen);
  assert.deepEqual(state.items, before);
  assert.deepEqual(reduce(state, { type: "clear" }), state);
  state = reduce(state, { type: "cancelConfirmation" });
  assert.deepEqual(state.items, before);
  state = reduce(state, { type: "requestConfirmation" });
  state = reduce(state, { type: "confirmed" });
  assert.equal(state.step, 1);
  assert.equal(state.confirmationOpen, false);
  assert.equal(state.picker.type, "products");
  assert.deepEqual(state.items, []);
  assert.ok(summary(state).includes("Orden vacía"));
  assert.ok(summary(state).includes("$00.00"));
  state = pick(reduce(state, { type: "begin" }), simpleProduct, "new-simpleProduct");
  assert.equal(total(state.items), 50);
});

test("a fresh order starts empty without retaining pending orders", () => {
  const active = pick(reduce(initialCheckout(), { type: "begin" }), simpleProduct, "simpleProduct-1");
  const restored = reduce(initialCheckout(), { type: "load", items: active.items, editing: false });
  assert.deepEqual(restored.items, []);
  assert.equal(restored.step, 1);
  assert.ok(!("pendingDraft" in restored));
  assert.ok(summary(restored).includes("$00.00"));
});

test("new order summary puts the most recently added product first", () => {
  let state = reduce(initialCheckout(), { type: "begin" });
  state = pick(state, simpleProduct, "first");
  state = pick(state, coffee, "second", coffee.variants[0]);
  state = pick(state, empanada, "third", empanada.variants[0]);
  assert.deepEqual(state.items.map(item => item.id), ["third", "second", "first"]);
  state = pick(state, simpleProduct, "repeat");
  assert.deepEqual(state.items.map(item => [item.id, item.quantity]), [["first", 2], ["third", 1], ["second", 1]]);
  const markup = summary(state);
  assert.ok(markup.indexOf('data-line-id="first"') < markup.indexOf('data-line-id="third"'));
  assert.ok(markup.indexOf('data-line-id="third"') < markup.indexOf('data-line-id="second"'));
  const restored = reduce(initialCheckout(), { type: "load", items: state.items, active:true, editing:false });
  assert.deepEqual(restored.items, state.items);
});

test("unavailable session storage cannot interrupt the in-memory review handoff", () => {
  const state = pick(reduce(initialCheckout(), { type: "begin" }), simpleProduct, "simpleProduct-1");
  const draft = {items:state.items,category:"Bebidas"};
  assert.doesNotThrow(() => writeReviewDraft("memory-only-test",draft));
  assert.deepEqual(takeReviewDraft("memory-only-test"),draft);
  assert.equal(readReviewDraft("memory-only-test"),undefined);
});

test("existing order editing loads the active lines", () => {
  const original = pick(reduce(initialCheckout(), { type: "begin" }), simpleProduct, "existing");
  const editing = reduce(initialCheckout(), { type: "load", items: original.items, editing: true });
  assert.equal(editing.step, 2);
  assert.equal(total(editing.items), 50);
});

test("saved order lines can be crossed out and restored without losing their original details", () => {
  const original = pick(reduce(initialCheckout(), { type: "begin" }), simpleProduct, "existing");
  let state = reduce(initialCheckout(), { type: "load", items: original.items, editing: true });
  assert.match(summary(state, true), /aria-label="Tachar /);
  assert.ok(!summary(state, false).includes("summary-crossout"));
  state = reduce(state, { type: "toggleCrossout", id: "existing" });
  assert.deepEqual(state.items, [{ ...original.items[0], crossedOut: true }]);
  assert.equal(total(state.items), 0);
  assert.match(summary(state, true), /summary-item crossed-out/);
  assert.match(summary(state, true), /aria-label="Restaurar /);
  assert.match(summary(state, true), /\$0\.00/);
  assert.deepEqual(reduce(state, {type:"adjust", id:"existing", delta:1}).items, state.items);
  assert.ok(reduce(state, {type:"requestConfirmation"}).confirmationOpen);
  state = pick(state, simpleProduct, "new-line");
  assert.equal(state.items.length, 2);
  assert.equal(total(state.items), 50);
  state = reduce(state, { type: "toggleCrossout", id: "existing" });
  assert.equal(total(state.items), 100);
  assert.equal(state.items.find(item => item.id === "existing").crossedOut, false);
});

test("cancelling an active order resets the cycle without saving", () => {
  let state = pick(reduce(initialCheckout(), { type: "begin" }), simpleProduct, "simpleProduct-1");
  state = reduce(state, { type: "selectVariant", product: empanada });
  state = reduce(state, { type: "cancelOrder" });
  assert.equal(state.step, 1);
  assert.deepEqual(state.items, []);
  assert.equal(state.picker.type, "products");
  assert.ok(summary(state).includes("$00.00"));
});

test("history header offers both workflow tabs and confirmation uses the green action", () => {
  const Header = require("../app/header.tsx").default;
  const markup = renderToStaticMarkup(React.createElement(Header, {active:"history"}));
  assert.ok(markup.includes("Nueva orden"));
  assert.match(markup, /class="workflow-tab" aria-current="page" href="\/history">Órdenes<\/a>/);
  assert.match(markup, /href="\/orders">Productos<\/a>/);
  assert.match(markup, /href="\/orders\/review">Nueva orden<\/a>/);
  assert.ok(markup.indexOf("Órdenes</a>") < markup.indexOf("Productos</a>"));
  assert.ok(!markup.includes("Cancelar orden"));
  const state = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "simpleProduct-1");
  assert.ok(summary(state).includes("confirm-order-action"));
});

test("editing uses a dedicated edit action while new orders retain confirmation", () => {
  const state = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "edit-product");
  const markup = renderToStaticMarkup(React.createElement(Summary, {
    items: state.items, busy: false, editable: true, editing: true,
    adjust() {}, remove() {}, confirm() {},
  }));
  assert.match(markup, /class="primary edit-order-action"[^>]*>[\s\S]*?Editar<\/button>/);
  assert.ok(!markup.includes("Guardar cambios"));
  assert.ok(!markup.includes("confirm-order-action"));
  assert.match(summary(state), /class="primary confirm-order-action"[^>]*>[\s\S]*?Crear orden<\/button>/);
});

test("catalog stays visible before starting and retains the selected category when an order begins", () => {
  let state = initialCheckout();
  assert.equal(state.picker.type, "products");
  state = reduce(state, { type: "category", category: "Bebidas" });
  assert.equal(state.step, 1);
  assert.equal(state.category, "Bebidas");
  state = reduce(state, { type: "begin" });
  assert.equal(state.picker.type, "products");
  assert.equal(state.category, "Bebidas");
});

test("direct product taps add successive units without reopening the picker", () => {
  let state = reduce(initialCheckout(), { type: "begin" });
  assert.equal(state.step, 2);
  assert.equal(state.picker.type, "products");
  state = reduce(state, { type: "add", product: simpleProduct, lineId: "direct-simpleProduct" });
  assert.equal(total(state.items), 50);
  assert.equal(state.picker.type, "products");
  state = reduce(state, { type: "add", product: simpleProduct, lineId: "second-simpleProduct" });
  assert.equal(total(state.items), 100);
  assert.equal(state.items[0].quantity, 2);
  assert.equal(state.picker.type, "products");
  state = reduce(state, { type: "cancelOrder" });
  assert.equal(state.picker.type, "products");
  assert.deepEqual(state.items, []);
});

test("category tabs have distinct colors and show only the selected panel", () => {
  const CategoryTabs = require("../app/category-tabs.tsx").default;
  const categories = [...new Set(products.map(product => product.category))];
  const markup = renderToStaticMarkup(React.createElement(CategoryTabs, {
    categories, activeCategory: categories[1], select() {}, children: category => category,
  }));
  assert.equal((markup.match(/role="tab"/g) || []).length, categories.length);
  assert.equal((markup.match(/aria-selected="true"/g) || []).length, 1);
  assert.equal((markup.match(/role="tabpanel"/g) || []).length, categories.length);
  assert.equal((markup.match(/hidden=""/g) || []).length, categories.length - 1);
  const colors = [...markup.matchAll(/--tab-bg:([^;]+)/g)].map(match => match[1]);
  assert.equal(new Set(colors).size, categories.length);
});

test("product cards are passive and contain only one dedicated accessible add button", () => {
  const ProductTile = require("../app/product-tile.tsx").default;
  const tile = (product, items = []) => renderToStaticMarkup(React.createElement(ProductTile, {product, items, busy:false, choose(){}}));
  const basic = tile(simpleProduct);
  assert.ok(basic.startsWith('<div class="product-tile"'));
  assert.equal((basic.match(/<button\b/g) || []).length, 1);
  assert.match(basic, /<button[^>]+class="item-add-button"[^>]+aria-label="Agregar/);
  const variant = tile(empanada);
  assert.match(variant, /aria-label="Elegir/);
  assert.match(variant, /<span class="tile-price"><\/span>/);
  assert.match(basic, /<span class="tile-price">\$0\.50<\/span>/);
  const selected = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "selected-simpleProduct");
  assert.match(basic, /class="tile-count" data-empty="true" aria-hidden="true"/);
  assert.match(basic, /class="tile-meta"><span class="tile-count"[^>]*>0<\/span><span class="tile-price">/);
  assert.match(tile(simpleProduct, selected.items), /class="tile-count" data-empty="false" aria-label="1 en la orden"/);
  assert.match(tile(simpleProduct, [{...selected.items[0], quantity:1500}]), /aria-label="1500 en la orden"[^>]*>999\+<\/span>/);
});

test("variant options are displayed in a modal with dedicated add buttons", () => {
  const VariantPicker = require("../app/variant-picker.tsx").default;
  const markup = renderToStaticMarkup(React.createElement(VariantPicker, {product:empanada,items:[],busy:false,choose(){},close(){}}));
  assert.match(markup, /<dialog[^>]*class="variant-dialog"[^>]*aria-labelledby="variant-title"/);
  assert.match(markup, /aria-label="Cerrar"/);
  assert.equal((markup.match(/<div class="variant-option"/g) || []).length, empanada.variants.length);
  assert.equal((markup.match(/class="item-add-button"/g) || []).length, empanada.variants.length);
});

test("the add-products modal counts only newly added lines, including variants", () => {
  const ProductTile = require("../app/product-tile.tsx").default;
  const VariantPicker = require("../app/variant-picker.tsx").default;
  const { addOrderItem } = require("../app/models.ts");
  const variant = empanada.variants[0];
  const savedItems = addOrderItem(addOrderItem([], simpleProduct, undefined, "saved-simple"), empanada, variant, "saved-variant")
    .map(item => ({ ...item, quantity: 5 }));
  const lockedItemIds = new Set(savedItems.map(item => item.id));
  const tile = (product, items) => renderToStaticMarkup(React.createElement(ProductTile, { product, items, lockedItemIds, busy:false, choose(){} }));
  const variants = items => renderToStaticMarkup(React.createElement(VariantPicker, { product:empanada, items, lockedItemIds, busy:false, choose(){}, close(){} }));
  assert.match(tile(simpleProduct, savedItems), /class="tile-count" data-empty="true"/);
  assert.match(tile(empanada, savedItems), /class="tile-count" data-empty="true"/);
  assert.doesNotMatch(variants(savedItems), /5 en (?:la orden|esta edición)/);
  const items = addOrderItem(addOrderItem(savedItems, simpleProduct, undefined, "new-simple", lockedItemIds), empanada, variant, "new-variant", lockedItemIds);
  assert.match(tile(simpleProduct, items), /aria-label="1 en esta edición"/);
  assert.match(tile(empanada, items), /aria-label="1 en esta edición"/);
  assert.match(variants(items), /<small>1 en esta edición<\/small>/);
  assert.deepEqual(items.slice(0, 2), savedItems);
});

test("the add-products modal stages additions and shows a dynamic confirmation count", () => {
  const { addOrderItem } = require("../app/models.ts");
  const { default: OrderProductPicker, pendingProductItems, AddProductsAction } = require("../app/order-product-picker.tsx");
  const ProductTile = require("../app/product-tile.tsx").default;
  const lockedItemIds = new Set(["saved"]);
  const saved = addOrderItem([], simpleProduct, undefined, "saved");
  const original = addOrderItem(saved, simpleProduct, undefined, "earlier-edit", lockedItemIds);
  let draft = addOrderItem(original, simpleProduct, undefined, "unused", lockedItemIds);
  draft = addOrderItem(draft, empanada, empanada.variants[0], "new-variant", lockedItemIds);
  const pending = pendingProductItems(original, draft);
  assert.deepEqual(pending.map(item => [item.id, item.quantity]), [["earlier-edit", 1], ["new-variant", 1]]);
  assert.equal(original[1].quantity, 1);
  assert.equal(draft[1].quantity, 2);
  assert.deepEqual(pendingProductItems(original, original), []);
  const renderAction = count => renderToStaticMarkup(React.createElement(AddProductsAction, { count, confirm(){} }));
  assert.match(renderAction(0), /disabled=""[^>]*>.*Agregar 0 productos/);
  assert.match(renderAction(1), /Agregar 1 producto<\/button>/);
  assert.match(renderAction(2), /Agregar 2 productos<\/button>/);
  const markup = renderToStaticMarkup(React.createElement(OrderProductPicker, { items:original, lockedItemIds, confirm(){}, close(){} }));
  assert.match(markup, /class="variant-dialog-close" aria-label="Cerrar"/);
  assert.match(markup, /class="order-product-dialog-footer"/);
  assert.ok(!markup.includes("Listo"));
  const tile = renderToStaticMarkup(React.createElement(ProductTile, { product:simpleProduct, items:draft, countItems:pending, lockedItemIds, busy:false, choose(){} }));
  assert.match(tile, /aria-label="1 por agregar"/);
});

test("closing the variant modal preserves products, category and existing order lines", () => {
  let state = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "simpleProduct-existing");
  state = reduce(state, {type:"category",category:"Extras"});
  state = reduce(state, {type:"selectVariant",product:empanada});
  assert.equal(state.picker.type,"variant");
  state = reduce(state, {type:"backFromVariant"});
  assert.equal(state.picker.type,"products");
  assert.equal(state.category,"Extras");
  assert.equal(total(state.items),50);
});

test("editor displays a compact total and count; summary tab has confirmation but no empty-order action", () => {
  const CheckoutTotal = require("../app/checkout-total.tsx").default;
  const state = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "review-simpleProduct");
  const markup = renderToStaticMarkup(React.createElement(CheckoutTotal, {items:state.items,disabled:false,review(){}}));
  assert.ok(!markup.includes("Revisar orden"));
  assert.ok(markup.includes("$0.50"));
  assert.match(markup, /1 producto</);
  assert.ok(!markup.includes("Crear orden"));
  assert.ok(!markup.includes(simpleProduct.name));
  const review = summary(state);
  assert.match(review, /Crear orden/);
  assert.match(markup, /class="checkout-total-bar"/);
  assert.match(review, /class="checkout-total-bar"/);
  assert.match(review, /class="checkout-total-side"><button/);
  assert.ok(!review.includes("checkout-product-count"));
  assert.ok(!review.includes("review-product-count"));
  assert.ok(!review.includes("Resumen de orden"));
  assert.ok(review.includes(simpleProduct.name));
  assert.ok(!review.includes("Vaciar orden"));
});

test("review drafts persist separately for new and existing orders and restore the editor category", () => {
  const store = storage();
  let state = pick(reduce(initialCheckout(), {type:"begin"}), simpleProduct, "review-simpleProduct");
  state = reduce(state, {type:"category",category:"Bebidas"});
  writeReviewDraft(undefined, {items:state.items,category:state.category}, store);
  writeReviewDraft("existing-order", {items:[],category:"Extras"}, store);
  const draft = readReviewDraft(undefined, store);
  const restored = reduce(initialCheckout(), {type:"load",items:draft.items,editing:false,active:true,category:draft.category});
  assert.equal(restored.step,2);
  assert.equal(restored.category,"Bebidas");
  assert.equal(total(restored.items),50);
  assert.deepEqual(readReviewDraft("existing-order",store),{items:[],category:"Extras"});
  clearReviewDraft(undefined,store);
  assert.equal(readReviewDraft(undefined,store),undefined);
  assert.ok(readReviewDraft("existing-order",store));
});

test("compact summary counts all units, not just distinct product lines, and resets to zero", () => {
  const CheckoutTotal = require("../app/checkout-total.tsx").default;
  const render = items => renderToStaticMarkup(React.createElement(CheckoutTotal, {items,disabled:false,review(){}}));
  const items = [{id:"one",name:"Café",priceCents:50,quantity:3},{id:"two",name:"Empanada",priceCents:100,quantity:2}];
  assert.match(render(items), /5 productos</);
  assert.match(render(items), /\$3\.50/);
  assert.match(render([]), /0 productos</);
  assert.match(render([]), /\$00\.00/);
});
test("coffee offers water and milk variants with the correct independent prices", () => {
  const ProductTile = require("../app/product-tile.tsx").default;
  const VariantPicker = require("../app/variant-picker.tsx").default;
  assert.equal(coffee.name, "Café");
  assert.equal(coffee.category, "Bebidas");
  assert.deepEqual(coffee.variants.map(({name, priceCents}) => [name, priceCents]), [["En agua", 50], ["En leche", 100]]);
  const tile = renderToStaticMarkup(React.createElement(ProductTile, {product:coffee,items:[],busy:false,choose(){}}));
  assert.match(tile, /2 opciones/);
  assert.match(tile, /<span class="tile-price"><\/span>/);
  assert.match(tile, /aria-label="Elegir/);
  const modal = renderToStaticMarkup(React.createElement(VariantPicker, {product:coffee,items:[],busy:false,choose(){},close(){}}));
  assert.ok(modal.includes("En agua") && modal.includes("$0.50"));
  assert.ok(modal.includes("En leche") && modal.includes("$1.00"));
  let state = reduce(initialCheckout(), {type:"begin"});
  const unselected = reduce(state, {type:"add",product:coffee,lineId:"no-variant"});
  assert.deepEqual(unselected.items, []);
  state = pick(state, coffee, "water", coffee.variants[0]);
  state = pick(state, coffee, "milk", coffee.variants[1]);
  state = pick(state, coffee, "another-water", coffee.variants[0]);
  assert.deepEqual(state.items.map(item => [item.variantId,item.quantity,item.priceCents]), [["agua",2,50],["leche",1,100]]);
  assert.equal(total(state.items),200);
});

test("chocolatada can be added directly without a preparation variant", () => {
  const chocolate = products.find(product => product.id === "leche-con-chocolate");
  assert.equal(chocolate.name, "Chocolatada");
  assert.equal(chocolate.category, "Bebidas");
  assert.equal(chocolate.variants, undefined);
  assert.equal(chocolate.variantLabel, undefined);
  const ProductTile = require("../app/product-tile.tsx").default;
  const tile = renderToStaticMarkup(React.createElement(ProductTile, {product:chocolate,items:[],busy:false,choose(){}}));
  assert.match(tile, /aria-label="Agregar Chocolatada, \$1\.00"/);
  assert.doesNotMatch(tile, /aria-label="Elegir/);
  const state = pick(reduce(initialCheckout(), {type:"begin"}), chocolate, "chocolate-milk");
  assert.equal(total(state.items),100);
  assert.equal(state.items[0].variantName,undefined);
});

test("destructive actions use an accessible in-app confirmation dialog with separate choices", () => {
  const ActionConfirmPrompt = require("../app/action-confirm-prompt.tsx").default;
  const props = {
    title: "Cancelar orden", description: "Se descartarán los productos seleccionados.",
    confirmLabel: "Sí, cancelar", cancelLabel: "Mantener orden", confirm(){}, cancel(){},
  };
  const markup = renderToStaticMarkup(React.createElement(ActionConfirmPrompt, props));
  assert.match(markup, /<dialog[^>]+role="alertdialog"/);
  assert.ok(markup.includes("Mantener orden") && markup.includes("Sí, cancelar"));
  assert.match(markup, /class="primary destructive-confirm-action"/);
  assert.equal((markup.match(/<button\b/g) || []).length, 2);
  const busy = renderToStaticMarkup(React.createElement(ActionConfirmPrompt, {...props,busy:true,error:"No se pudo guardar."}));
  assert.equal((busy.match(/disabled=""/g) || []).length, 2);
  assert.match(busy, /role="alert"/);
  for (const source of ["../app/register.tsx", "../app/items/catalog.tsx"]) {
    const code = fs.readFileSync(require.resolve(source), "utf8");
    assert.ok(!/window\.(confirm|alert|prompt)\s*\(/.test(code));
    if (source.includes("/items/")) assert.ok(code.includes("<ActionConfirmPrompt"));
  }
});

test("product confirmations highlight the product name within the question instead of repeating it below", () => {
  const ActionConfirmPrompt = require("../app/action-confirm-prompt.tsx").default;
  const title = React.createElement(React.Fragment, null, "¿Quitar ", React.createElement("strong", { className: "action-product-name" }, "Café"), "?");
  const markup = renderToStaticMarkup(React.createElement(ActionConfirmPrompt, { title, confirmLabel:"Quitar", cancel(){}, confirm(){} }));
  assert.match(markup, /<h2[^>]*>¿Quitar <strong class="action-product-name">Café<\/strong>\?<\/h2>/);
  assert.doesNotMatch(markup, /aria-describedby=|<p\b/);
  for (const file of ["../app/order-summary.tsx", "../app/items/catalog.tsx"]) {
    const source = fs.readFileSync(require.resolve(file), "utf8");
    assert.match(source, /title=\{<>¿[^<]*<strong className="action-product-name">/);
  }
});
test("new order ID survives review, back to editor and a save retry", () => {
  const session = storage();
  const draft = { items: [{ id: "one", name: "Cafe", quantity: 2, priceCents: 100 }], category: "Bebidas", creationId: crypto.randomUUID(), tableNumber: 4 };
  writeReviewDraft(undefined, draft, session);
  assert.deepEqual(readReviewDraft(undefined, session), draft);
  const editorDraft = takeReviewDraft(undefined, session);
  assert.equal(editorDraft.creationId, draft.creationId);
  writeReviewDraft(undefined, editorDraft, session);
  assert.equal(readReviewDraft(undefined, session).creationId, draft.creationId);
  clearReviewDraft(undefined, session);
  assert.equal(readReviewDraft(undefined, session), undefined);
});

test("workflow header has products and summary navigation without order cancellation", () => {
  const Header = require("../app/header.tsx").default;
  const markup = renderToStaticMarkup(React.createElement(Header, {
    active: "order",
    workflow: { selected: "summary", disabled: false, select() {} },
  }));
  assert.match(markup, /Productos<\/button>/);
  assert.match(markup, /aria-current="page">Nueva orden<\/button>/);
  assert.ok(!markup.includes("Cancelar orden"));
  assert.ok(!markup.includes("Volver"));
});

test("table selection hides the order number but waits for it before saving", () => {
  const Prompt = require("../app/order-confirm-prompt.tsx").default;
  const props = { items: [{ id: "one", name: "Cafe", quantity: 1, priceCents: 100 }],
    busy: false, editing: false, error: "", tableNumber: 2, selectTable() {}, cancel() {}, confirm() {} };
  const markup = renderToStaticMarkup(React.createElement(Prompt, { ...props, orderNumber: 42, numberLoading: false }));
  assert.ok(!markup.includes("order-confirm-number"));
  assert.ok(!markup.includes("#42"));
  assert.ok(markup.indexOf("order-confirm-total") < markup.indexOf("order-table-picker"));
  assert.match(markup, /class="order-table-picker"[^>]*><legend id="order-confirm-title">Seleccionar mesa<\/legend><div class="order-table-grid">/);
  assert.ok(!markup.includes("order-confirm-description"));
  const promptSource = fs.readFileSync(require.resolve("../app/order-confirm-prompt.tsx"), "utf8");
  assert.ok(promptSource.includes("onCancel={event => event.preventDefault()}"));
  assert.ok(!promptSource.includes("event.target === event.currentTarget"));
  assert.ok(!markup.includes("Crear orden?"));
  assert.match(markup, /class="primary confirm-order-action"[^>]*>[\s\S]*?Crear<\/button>/);
  assert.equal((markup.match(/class="order-table-button"/g) || []).length, 4);
  assert.match(markup, /aria-label="Mesa 2" aria-pressed="true"><span class="order-table-label">Mesa<\/span><strong>2<\/strong><\/button>/);
  assert.match(markup, /aria-label="Mesa 4" aria-pressed="false"><span class="order-table-label">Mesa<\/span><strong>4<\/strong><\/button>/);
  const unselected = renderToStaticMarkup(React.createElement(Prompt, { ...props, tableNumber: undefined, orderNumber: 42, numberLoading: false }));
  assert.match(unselected, /class="primary confirm-order-action" disabled=""/);
  const pending = renderToStaticMarkup(React.createElement(Prompt, { ...props, orderNumber: null, numberLoading: true }));
  assert.match(pending, /class="primary confirm-order-action" disabled=""/);
});


test("saved order remains in the confirmation dialog with only an OK action", () => {
  const Prompt = require("../app/order-confirm-prompt.tsx").default;
  const savedOrder = { id: "order", number: 42, tableNumber: 3, createdAt: "2026-12-25T12:00:00Z",
    items: [{ id:"one", name:"Cafe", quantity:2, priceCents:100 }] };
  const markup = renderToStaticMarkup(React.createElement(Prompt, {
    items: [], orderNumber: null, numberLoading: false, busy: false, error: "", savedOrder,
    selectTable() {}, acknowledge() {}, cancel() {}, confirm() {},
  }));
  assert.ok(!markup.includes("order-confirm-number"));
  assert.ok(!markup.includes("order-confirm-total"));
  assert.match(markup, /id="order-confirm-title">Orden creada/);
  assert.match(markup, /class="order-success-number">#42<\/p>/);
  assert.ok(!markup.includes("Mesa 3"));
  assert.match(markup, />OK<\/button>/);
  assert.equal((markup.match(/<button\b/g) || []).length, 1);
  assert.ok(!markup.includes("Seleccionar mesa"));
  assert.equal(reduce(initialCheckout(), { type:"confirmed" }).notice, "");
});
test("all application pages place the shared header outside a dedicated scroll region", () => {
  const AppShell = require("../app/app-shell.tsx").default;
  const markup = renderToStaticMarkup(React.createElement(AppShell, {
    header: React.createElement("header", null, "Nav"),
  }, React.createElement("main", null, "Page")));
  assert.match(markup, /class="app-shell"><header>Nav<\/header><div class="app-page-scroll"[^>]*><main>Page<\/main>/);
  for (const file of ["../app/register.tsx","../app/items/catalog.tsx"]) {
    assert.match(fs.readFileSync(require.resolve(file), "utf8"), /<AppShell[^>]*header=\{<Header/);
  }
});

test("cancelling the confirmation clears the selected table without discarding the order", () => {
  const source = fs.readFileSync(require.resolve("../app/register.tsx"), "utf8");
  const handler = source.match(/function cancelConfirmation\(\)[\s\S]*?\n  \}/)[0];
  assert.match(handler, /setTableNumber\(undefined\)/);
  assert.match(handler, /type: "cancelConfirmation"/);
  assert.ok(!handler.includes("clearReviewDraft"));
});
test("app opens saved orders and acknowledges a saved checkout by navigating to the orders list", () => {
  const home = fs.readFileSync(require.resolve("../app/page.tsx"), "utf8");
  assert.match(home, /redirect\("\/history"\)/);
  const register = fs.readFileSync(require.resolve("../app/register.tsx"), "utf8");
  const acknowledge = register.match(/function acknowledgeSavedOrder\(\)[\s\S]*?\n  \}/)[0];
  assert.match(acknowledge, /router.replace\("\/history"\)/);
});

const OrderList = require("../app/order-list.tsx").default;
const historyNow = Date.parse("2026-12-25T12:00:00Z");
const historyOrders = [
  { id: "first", number: 2, tableNumber: 1, createdAt: new Date(historyNow - 60000).toISOString(),
    items: [{ id: "coffee", name: "Cafe", priceCents: 100, quantity: 2 }] },
  { id: "second", number: 1, tableNumber: 2, createdAt: new Date(historyNow - 120000).toISOString(),
    items: [{ id: "lunch", name: "Almuerzo", priceCents: 250, quantity: 1 }] },
];
function renderHistory(selectedId) {
  return renderToStaticMarkup(React.createElement(OrderList, {
    orders: historyOrders, now: historyNow, selectedId, busy: false, select() {}, edit() {},
  }));
}
test("orders tab totals all active products without displaying product summaries", () => {
  const orders = historyOrders.map((order, index) => index ? order : { ...order, items: order.items.map(item => ({ ...item, crossedOut: true })) });
  const markup = renderToStaticMarkup(React.createElement(OrderList, {orders, now:historyNow, selectedId:null, busy:false, select(){}}));
  assert.match(markup, /class="orders-total"[^>]*>.*?<strong>\$2\.50<\/strong>/);
  assert.match(markup, /class="history-order-total">\$0\.00/);
  assert.ok(!markup.includes("Cafe"));
  assert.ok(!markup.includes("history-order-products"));
});
test("saved order heading includes only the order identity and time, not the product summary", () => {
  const markup = renderHistory(null);
  const heading = markup.slice(markup.indexOf('class="history-order-heading"'));
  assert.match(heading, /class="history-order-number">#2<\/span>/);
  assert.match(heading, /class="history-order-number">#1<\/span>/);
  assert.match(heading, /history-order-time/);
  assert.match(heading, /history-order-total/);
  assert.match(heading, /class="history-order-identity"><span class="history-order-number">#2<\/span><time class="history-order-time"[^>]*>[^<]*<\/time><\/span><strong class="history-order-total">/);
  assert.ok(!heading.includes("history-order-table"));
  assert.ok(!heading.includes("Mesa"));
  assert.ok(!heading.includes("Cafe"));
  assert.ok(!markup.includes("history-order-products"));
});
test("saved order actions appear only below the selected order heading", () => {
  const initial = renderHistory(null);
  assert.equal((initial.match(/aria-expanded="false"/g) || []).length, 2);
  assert.ok(!initial.includes("history-order-actions"));
  for (const id of ["first", "second"]) {
    const markup = renderHistory(id);
    assert.equal((markup.match(/class="history-order-row selected"/g) || []).length, 1);
    assert.equal((markup.match(/aria-expanded="true"/g) || []).length, 1);
    assert.equal((markup.match(/class="history-order-actions"/g) || []).length, 1);
    const row = markup.match(/<article class="history-order-row selected">[\s\S]*?<\/article>/)[0];
    assert.ok(row.indexOf("history-order-heading") < row.indexOf("history-order-actions"));
    assert.ok(row.includes(`id="order-actions-${id}"`));
    assert.ok(!row.includes(`/order?id=${id}`));
    assert.match(row, /aria-label="Editar orden"/);
    assert.ok(!row.includes("Eliminar"));
  }
});

test("dedicated saved-order editor contains only the selected order and cancel, confirm and add controls", () => {
  const { SavedOrderEditorView } = require("../app/saved-order-editor.tsx");
  const draft = { ...historyOrders[0], items: [{ ...historyOrders[0].items[0], crossedOut: true }] };
  const markup = renderToStaticMarkup(React.createElement(SavedOrderEditorView, { order: draft, busy: false, hasChanges: true, error: "", changeItems(){}, cancel(){}, confirm(){} }));
  assert.match(markup, /class="locked-order-editor-page"/);
  assert.match(markup, /class="inline-order-total"[^>]*>.*?<strong>\$0\.00<\/strong>/);
  assert.match(markup, /summary-item crossed-out/);
  assert.match(markup, /Restaurar Cafe/);
  assert.match(markup, /tap-counter locked-quantity/);
  assert.ok(!markup.includes('aria-label="Sumar Cafe"'));
  assert.ok(!markup.includes('aria-label="Restar Cafe"'));
  assert.match(markup, /Agregar producto/);
  assert.match(markup, /Guardar cambios/);
  assert.match(markup, /Cancelar/);
  assert.ok(!markup.includes("Almuerzo"));
  assert.ok(!markup.includes("history-order-actions"));
  assert.ok(!markup.includes("main-header"));
  assert.ok(!markup.includes("orders-total"));
  assert.ok(!markup.includes("history-order-list"));
  const register = fs.readFileSync(require.resolve("../app/register.tsx"), "utf8");
  const route = fs.readFileSync(require.resolve("../app/order/page.tsx"), "utf8");
  assert.match(register, /edit=\{order => router\.replace\("\/order\?id="/);
  assert.match(route, /<SavedOrderEditor key=\{id\} id=\{id\}/);
  assert.equal(total(historyOrders[0].items), 200);
});

test("order editor confirms only actual changes, and disables confirmation again when they are reverted", () => {
  const { hasOrderItemChanges } = require("../app/models.ts");
  const { SavedOrderEditorView } = require("../app/saved-order-editor.tsx");
  const original = historyOrders[0];
  const added = { ...original.items[0], id: "new-coffee", quantity: 1 };
  const render = (items, busy = false) => renderToStaticMarkup(React.createElement(SavedOrderEditorView, { order: { ...original, items }, hasChanges: hasOrderItemChanges(original.items, items), busy, error:"", changeItems(){}, cancel(){}, confirm(){} }));
  const disabled = /class="primary confirm-order-action" disabled=""/;
  assert.match(render(original.items), disabled);
  assert.doesNotMatch(render([{ ...original.items[0], crossedOut: true }]), disabled);
  assert.match(render([{ ...original.items[0], crossedOut: false }]), disabled);
  assert.doesNotMatch(render([...original.items, added]), disabled);
  assert.match(render([...original.items, added], true), disabled);
  assert.match(render([...original.items, added].filter(item => item.id !== added.id)), disabled);
  assert.equal(hasOrderItemChanges(original.items, [{ ...original.items[0], quantity: 3 }]), true);
});

test("saved quantities are display-only; newly added products have quantity controls and do not merge into saved lines", () => {
  const { addOrderItem } = require("../app/models.ts");
  const { OrderSummaryItems } = require("../app/order-summary.tsx");
  const original = addOrderItem([], simpleProduct, undefined, "saved-line");
  const lockedItemIds = new Set(["saved-line"]);
  let items = addOrderItem(original, simpleProduct, undefined, "new-line", lockedItemIds);
  items = addOrderItem(items, simpleProduct, undefined, "another-line", lockedItemIds);
  assert.deepEqual(items.map(item => [item.id, item.quantity]), [["saved-line", 1], ["new-line", 2]]);
  const markup = renderToStaticMarkup(React.createElement(OrderSummaryItems, { items, busy:false, editable:true, editing:true, lockedItemIds, adjust(){}, remove(){}, toggleCrossout(){} }));
  const oldRow = markup.slice(markup.indexOf('data-line-id="saved-line"'), markup.indexOf('data-line-id="new-line"'));
  const newRow = markup.slice(markup.indexOf('data-line-id="new-line"'));
  assert.match(oldRow, /locked-quantity/);
  assert.match(oldRow, /aria-label="Cantidad de [^"]+">1<\/strong>/);
  assert.match(oldRow, /aria-label="Tachar /);
  assert.doesNotMatch(oldRow, /aria-label="(?:Sumar|Restar) /);
  assert.match(newRow, /aria-label="Sumar /);
  assert.match(newRow, /aria-label="Restar /);
  assert.match(newRow, /aria-label="Cantidad de [^"]+">2<\/strong>/);
  assert.match(newRow, /aria-label="Quitar /);
  assert.doesNotMatch(newRow, /aria-label="(?:Tachar|Restaurar) /);
  assert.doesNotMatch(oldRow, /aria-label="Quitar /);
});
