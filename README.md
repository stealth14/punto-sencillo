# Punto Sencillo

A small point-of-sale application using Next.js and TypeScript. The interface is in Spanish and uses USD.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Pages

- `/` — Touch-friendly checkout. Tap a product to add one unit, adjust quantities in the order summary, and save.
- `/items` — Create, list, edit and delete catalog products.
- `/history` — List, edit and delete saved orders.
- `/order?id=<order-id>` — Edit a saved order using the same product grid.

## Local data

- `items.json` — Business product catalog, initialized with four editable examples.
- `orders.json` — Saved orders and their line items.
- `app/models.ts` — The Item, OrderItem and Order types. Prices use integer cents to avoid floating-point currency errors.

Order lines store their product name and price at the time of sale. Catalog edits and deletions do not alter existing orders. An unsaved new order is kept in session storage.

The JSON files require a writable filesystem and are suitable for local development with one server process. For persistent Vercel deployment, migrate both files to a database.

## Checks

```bash
npm run build
npm run lint
```
