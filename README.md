# G-WEARS

The storefront and REST API are maintained as separate npm workspaces:

- `frontend/` contains the React/Vite application and local product images.
- `backend/` contains the Express API, MongoDB models, catalog data, and seed script.
- The root `.env` holds private API and database configuration. Vite only exposes variables prefixed with `VITE_`.

## Requirements

- Node.js 20+
- MongoDB Atlas or a local MongoDB replica set (order checkout uses transactions)

## Configure

1. Copy `.env.example` to `.env` in the project root.
2. Set `MONGODB_URI` to your MongoDB connection string. The example uses a local replica set; for Atlas, use the connection string provided by your cluster.
3. Generate a `JWT_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
4. Set a unique `ADMIN_INITIAL_PASSWORD` of at least 14 characters.
5. Install the workspace dependencies with `npm install`.

Never commit or share `.env`. After the first successful seed, remove `ADMIN_INITIAL_PASSWORD` from the file and keep the password in a password manager.

## Run

Run the frontend and backend in separate terminals from the project root:

```bash
npm run dev:frontend
```

```bash
npm run dev:backend
```

The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:5000`. Vite proxies `/api` requests to the backend. Alternatively, `npm run dev` starts both together.

## Seed catalog and admin

The API does not create example products or accounts when it starts. Seed the catalog and initial admin explicitly:

```bash
npm run seed
```

The idempotent seed script imports the starter inventory from `backend/data/catalog.json` and creates **Yogesh Shrestha** (`sthayogesh2062@gmail.com`) as admin only if the address is not already registered. It does not overwrite existing products, stock, or admin credentials. Replace the starter catalog with your verified inventory before taking real orders; the included records are setup data, not verified live inventory.

Products include a gender collection and a new-arrival flag. The Men and Women pages show only products assigned to that collection; New Arrivals shows only flagged products. In the admin portal, use the top **Add Product** action to add a name, category, price, stock, collection, and photo; use **Edit** in the Products table to update product details and replace its photo, or **Delete** to remove a product after confirmation. Photos are resized in the browser and saved with the product in MongoDB.

The admin Orders tab loads orders from the protected `/api/orders` endpoint and lets the admin update order status. Product and order action errors are shown in the admin UI.

Guests can browse products, but cart, checkout, wishlist, and order pages require an authenticated account. Add-to-cart, buy-now, and wishlist actions send guests to sign in and continue the requested action after authentication.

## Production

Build the frontend with `npm run build`; static files are written to `frontend/dist`. Start the API with `npm start`. Configure the frontend host to proxy `/api` to the backend, or set `VITE_API_URL` to the public API origin before building. Keep MongoDB and JWT credentials only in the backend/root environment; do not put secrets in `VITE_*` variables.

## Security and payments

- Passwords use bcrypt; API authorization checks the current MongoDB user and role.
- JWTs expire after two hours and are invalidated on logout or account deactivation.
- Authentication endpoints are rate-limited; security headers, CORS allowlisting, and request-size limits are enabled.
- Order prices and stock are verified against MongoDB, with stock updates and order creation in a transaction.
- Cash on Delivery is enabled. Khalti/eSewa remain disabled until merchant credentials and server-side provider verification are configured.

## Build

```bash
npm run build
npm run preview --workspace frontend
```
