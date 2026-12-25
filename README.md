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
- `/history` - List and edit saved orders. Deletion is not supported.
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

## Install as a mobile app (PWA)

The Next.js App Router keeps navigation client-side. The web app manifest, branded Android and Apple icons, standalone display mode, safe-area layout, and production service worker make the app installable over HTTPS without an app store.

- Android (Chrome): open the deployed site, open the browser menu, and choose Install app or Add to Home screen.
- iOS (Safari): open the deployed site, tap Share, choose Add to Home Screen, and enable Open as Web App if offered.

The app opens at /history (Órdenes). No install banner or extra checkout controls are required. Use a production build to test service worker registration (npm run build followed by npm start). HTTPS is required except on localhost.

This is an online-first POS: the service worker displays a connection error for offline launches and never caches API data or queues sales. Persistent production storage and cashier authentication are separate requirements; installation alone does not make local JSON writes work on Vercel.

## Typography

Change the global `--font-scale` parameter at the top of `app/globals.css`. The baseline is `1` (100%); the current value is `1.08` (108%); for example, `1.1` increases all app typography by 10%. Font sizes use rem units and adapt with the global scale. App labels are uppercase through CSS, without modifying product names or entered values in storage.

Use "--letter-spacing" for general uppercase text, "--label-letter-spacing" for action labels, and "--text-line-height" for default line height. Numeric totals and prices retain normal spacing.

## Order storage

Local development and self-hosted Node.js use the project-root `orders.json`. A writable file can be selected with the server-only `ORDERS_FILE` environment variable. In Vercel, orders are temporarily stored in `/tmp/punto-sencillo/orders.json` rather than the read-only deployment bundle.

The API reads the current file without caching. Writes are serialized and use atomic replacement, and a new checkout keeps a stable order ID when retrying the save. Corrupt files are not silently overwritten. Vercel's temporary directory is private to the running function instance and can be cleared; it is **not** durable or shared storage. A database is still necessary before accepting real sales.

Order numbering: the JSON file now contains an object with lastOrderNumber and orders. Legacy arrays are numbered oldest to newest on read and migrated on the next write. The preview does not consume a number; confirmation checks that it still matches the next number. Editing never changes or reuses assigned numbers.
