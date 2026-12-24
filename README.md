# Punto Sencillo

A small point-of-sale application using Next.js and TypeScript. The interface is in Spanish and uses USD.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Pages

- `/` — Touch-friendly checkout. Start a new order, repeatedly open the product picker to add one product at a time, and confirm directly from the order summary.
- `/items` — Create, list, edit and delete catalog products.
- `/history` — List, edit and delete saved orders.
- `/order?id=<order-id>` — Edit a saved order using the same product grid.

## Local data

- `items.json` — Business product catalog, imported from the business menu in prices.txt, with editable categories.
- `orders.json` — Saved orders and their line items.
- `app/models.ts` — The Item, OrderItem and Order types. Prices use integer cents to avoid floating-point currency errors.

Products can have optional named variants with independent prices (for example, fillings or flavors). A checkout tap on a product with variants opens a selection dialog. The same variant adds to its existing quantity, while different variants have separate order lines.

Order lines store their product name, selected variant and price at the time of sale. Catalog edits and deletions do not alter existing orders. An unsaved new order is kept in session storage.

The JSON files require a writable filesystem and are suitable for local development with one server process. For persistent Vercel deployment, migrate both files to a database.

## Checks

```bash
npm run build
npm run lint
```
