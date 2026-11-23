# Café POS

A full-stack point-of-sale system for a small café or restaurant: order taking (dine-in, takeaway, delivery), menu management with variants and reusable add-on groups, tables, billing, split payments, refunds, cashier shifts, customers, inventory purchases, operating expenses, staff, reports and audit logs.

> Inventory is a purchase ledger only. Remaining stock, recipe deductions, stock valuation and kitchen preparation-status management (KDS) are out of scope. Kitchen orders track submitted quantities and print only additions.

| Layer    | Stack |
| -------- | ----- |
| Frontend | React 19, TypeScript, Vite 7, React Router 7, TanStack Query 5, TanStack Table 8, Axios, Tailwind CSS 4, React Hook Form + Zod, Recharts, Lucide, Sonner |
| Backend  | Node 22, Express 5, TypeScript, Prisma 6, PostgreSQL 16, Zod 4, decimal.js, bcryptjs, pino, helmet, express-rate-limit |
| Ops      | Docker multi-stage images, Docker Compose, Nginx (unprivileged) |

```text
.
├── backend/              Express API (modular: routes → controller → service → repository)
├── frontend/             React SPA (feature-based folders)
├── docker-compose.yml    Production-like stack: db + migrate + backend + frontend
├── docker-compose.dev.yml  PostgreSQL only, for local hot-reload development
└── .env.example          Variables for docker compose
```

---

## 1. Quick start (local development, hot reload)

Prerequisites: Node.js ≥ 20.11 (22 LTS recommended), npm, Docker.

```bash
# 1. Start PostgreSQL (bound to 127.0.0.1:5432 only)
cp .env.example .env          # set shared SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD
docker compose -f docker-compose.dev.yml up -d

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev        # applies migrations and generates the Prisma client
npm run db:seed               # demo data and owner credentials from the root .env
npm run dev                   # http://localhost:4000/api/v1 (tsx watch)

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173  (proxies /api and /uploads to :4000)
```

Sign in at <http://localhost:5173> with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` from the **root `.env`**. Both local seeding and production Compose use this one shared pair; do not duplicate them in `backend/.env`. Production still rejects weak/default passwords (see §3).

Seeding leaves existing users unchanged. Updating `.env` does not reset an existing account's password; use the app's password-change or staff password-reset flow instead.

If port 5432 is taken, set `DEV_DB_PORT=5433` when starting the dev compose file and update `DATABASE_URL` accordingly.

---

## 2. Production-like stack (Docker Compose)

```bash
cp .env.example .env          # then set POSTGRES_PASSWORD, SEED_OWNER_* (and COOKIE_SECURE=true behind HTTPS)
docker compose up -d --build  # db → migrate (one-shot) → backend → frontend
docker compose run --rm migrate npx prisma db seed   # first install only
```

Open <http://localhost:8080> and sign in with the configured owner credentials. Login opens the app directly; changing your password in Account settings is optional.

```text
Browser ──► frontend (Nginx :8080) ──/api, /uploads──► backend (Express :4000) ──► db (PostgreSQL :5432)
             serves the SPA                              internal network only     no published port
```

How the stack is wired:

- **Single origin.** Nginx serves the SPA and reverse-proxies `/api` and `/uploads`. The browser only ever talks to one origin, which the `SameSite` session cookie and the CSRF cookie rely on. `VITE_API_BASE_URL` is a path (`/api/v1`), not a host.
- **Migrations run once.** The `migrate` service runs `prisma migrate deploy` and exits. `backend` starts only after it completes (`service_completed_successfully`), so several API replicas never race on migrations.
- **Readiness.** `db` has a `pg_isready` health check, `backend` a `/api/v1/health` check (it also pings the database), and `frontend` a `/healthz` check. All services have `restart: unless-stopped`.
- **Data.** PostgreSQL data lives in the `pgdata` volume and uploaded images and receipts in `uploads`. The database port is not published.
- **Hardening.**
  - Images are multi-stage builds.
  - Backend and Nginx run as non-root users.
  - No secrets are baked into images; everything comes from the environment.
  - Nginx adds `nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy`.

**Seeding in production** (`NODE_ENV=production` inside the migrator):

- It creates the business settings, expense categories and an owner from `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD`.
- It refuses the development password and anything shorter than 12 characters.
- The owner can use the configured password immediately; no first-login password setup is required.
- The demo menu and tables are added only when `SEED_DEMO_DATA=true`.

### Development vs production containers

|                  | `docker-compose.dev.yml` | `docker-compose.yml` |
| ---------------- | ------------------------ | -------------------- |
| Runs in Docker   | PostgreSQL only          | PostgreSQL, migrator, API, Nginx + SPA |
| API / frontend   | On the host with `tsx watch` / Vite HMR | Compiled `dist/` and static build |
| Database port    | `127.0.0.1:5432`         | Not published |
| Migrations       | `npx prisma migrate dev` (creates new migrations) | `prisma migrate deploy` (applies existing ones only) |

### Production Docker update (existing production database)

```bash
# Back up the database first. Keep the same root .env, Compose project and volumes.
# This reuses the production Compose database, not the separate dev database.
git fetch origin
git switch production
git pull --ff-only origin production

# Rebuild and restart; pending DB migrations run automatically before the API starts.
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 migrate
# No separate npm commands or seed command. Do not reset or delete volumes.
# Open http://localhost:8080 (or your configured host/port).
```

### Local update from `production` (existing database)

```bash
# Keep your existing .env files and DATABASE_URL; back up the database first.
# Stop the running backend/frontend. Do not reset or seed the database.
git fetch origin
git switch production
git pull --ff-only origin production

# Terminal 1: start the database only if you use this project's dev Docker setup
docker compose -f docker-compose.dev.yml up -d db
# Update the backend using your existing database
cd backend
npm ci
npm run prisma:generate
npm run db:deploy
npm run dev

# Terminal 2: from the project root, start the frontend
cd frontend
npm ci
npm run dev
# Open http://localhost:5173
```

---

## 3. Configuration

### Root `.env` (docker compose)

| Variable | Purpose |
| -------- | ------- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database credentials (password required) |
| `FRONTEND_PORT` | Host port for Nginx (default 8080) |
| `CORS_ORIGINS` | Allowed browser origins (comma-separated) |
| `COOKIE_SECURE` | `true` when served over HTTPS (required for real deployments) |
| `SESSION_TTL_HOURS` | Sliding session lifetime (default 12) |
| `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` | Shared owner credentials for local and production seeding; root values override old copies in `backend/.env` |
| `SEED_DEMO_DATA` | Include demo data during production seeding (development always includes it) |

### `backend/.env`

Validated with Zod at startup. The process exits with a clear message listing each invalid variable.

| Variable | Default | Notes |
| -------- | ------- | ----- |
| `NODE_ENV` | `development` | `production` disables pretty logs and error debug info |
| `PORT` | `4000` | |
| `DATABASE_URL` | — | Required |
| `CORS_ORIGINS` | — | Required, comma-separated |
| `SESSION_TTL_HOURS` | `12` | |
| `COOKIE_SECURE` | `false` | |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API (Compose sets `1`) — needed for correct client IPs and rate limits |
| `LOG_LEVEL` | `info` | pino level |
| `UPLOAD_DIR` / `MAX_UPLOAD_MB` | `./uploads` / `5` | Images (JPEG/PNG/WebP) and PDF receipts; magic bytes are checked |

### `frontend/.env`

| Variable | Default | Notes |
| -------- | ------- | ----- |
| `VITE_API_BASE_URL` | `/api/v1` | Keep it same-origin |
| `VITE_DEV_API_PROXY_TARGET` | `http://localhost:4000` | Vite dev proxy target |

### Business settings (in the app: **Administration → Settings**)

Covers currency (default NPR / `Rs.`), time zone (default `Asia/Kathmandu`), tax name/rate, whether tax applies to the service charge, service charge rate and the order types it applies to, default delivery fee, the cashier discount limit, receipt header/footer/logo, the order-number prefix, and which payment methods are enabled.

> **Tax rates are configuration, not law.** The seed fills in 13% VAT and a 10% dine-in service charge as demo values but leaves both switched off; enable them in Settings. Nothing is hard-coded per country. Verify local requirements before going live.

### Network printers and kitchen orders

An owner can add, edit and delete printers on the dedicated **Administration → Printers** page (`/printers`): enter a friendly name and the printer's private IPv4 address, choose Epson-compatible ESC/POS or Star and 58 mm or 80 mm paper, then optionally make it the default. Deleting a printer archives its configuration and removes it from the list and receipt chooser; deleting the default does not automatically select a replacement. Network printing uses TCP port **9100**. Assign the printer a static address or a DHCP reservation so the saved address stays valid.

- **Test connection** checks reachability without printing paper. A saved configuration is not a live connection indicator.
- **Test print** sends a small test receipt to an active printer through `node-thermal-printer`, without needing an order. It is a separate action from Test connection and is never automatically retried. Check the device for paper output.
- Open an order receipt, select an active printer and choose direct printing. Cashiers can use configured printers without permission to manage them.
- Direct printing calls `POST /orders/:id/print`: the backend loads that order from the database, formats its saved prices and sends it using `node-thermal-printer`. No request body is needed for the default printer; send `{ "printerId": "…" }` only to choose another saved printer. There is no print-job queue or delivery-status endpoint.
- **Sent** means the backend handed off receipt data; it does not confirm paper output. A timeout or interrupted response can leave delivery uncertain. Check the printer before explicitly starting another attempt to avoid duplicate receipts. Print requests are not automatically retried.
- **Browser print** remains a separate, explicit action; a network failure never opens it automatically.
- Direct receipts are text-only. Receipt logos and characters unsupported by the device's character set may require browser printing instead. USB/Bluetooth and operating-system printer queues are not configured here.

The **backend**, not the browser, connects to the printer. It must have a route to the printer's private network with outbound TCP 9100 allowed. A cloud-hosted API cannot reach a café LAN printer merely because the cashier's browser is on that LAN; use a backend on the local network or a properly secured network connection. For Docker, verify reachability from the backend container, not only from the host. Never expose the printer's port to the public internet.

Printing code lives in `backend/src/services/printing/`:

- `printer.ts` — shared network configuration, connection timeout and safe text handling.
- `layouts/order-receipt.ts` — customer receipt layout, including its date, status labels, items and totals.
- `layouts/test-receipt.ts` — the small printer-test layout.
- `layouts/kitchen-order.ts` — new kitchen quantities and their saved preparation details, without prices, customer contact or payment information.

For another receipt type, add one file under `layouts/` with its own input type and render function. The controller loads the required data, creates a printer with `createNetworkPrinter`, calls the chosen render function, then calls `await printer.execute()` once. Layouts only build receipt content; they do not query the database, connect to devices or send data. Reuse `sanitizePrinterText` for dynamic text.

**Kitchen orders:** the draft POS **Kitchen print** button replaces Place. It saves the order and sends its new quantities to the active default printer, or the first active configured printer if there is no default. **The same order stays open.** Add another item (or increase a quantity), then click **Kitchen print** again: only the additions are sent, not the earlier portions. With no active printer, the order stays saved and the quantities remain unsent; no chooser or print attempt occurs. Hold and payment actions do not send kitchen orders.

Example: send two coffees, add one tea, then send again. The second kitchen order contains only one tea. Increasing the coffees from two to three sends only one additional coffee. Reloading or opening the order on another device retains the submitted-quantity tracking.

- `POST /orders/:id/kitchen-print` requires `orders:create`. An empty body uses the default/first active printer; optional `{ "printerId": "…" }` selects an active saved printer. Open, held and completed orders with items are allowed; cancelled, merged and empty orders are rejected. No new quantities means no kitchen order or network send.
- Under the existing order-row lock, the backend reserves the new quantities and saves an immutable kitchen order snapshot before opening the printer socket. Concurrent clicks cannot reserve the same portions twice. Kitchen orders contain quantities, variants, add-on groups, item/order notes, order type and table/area when present, but never customer contact, prices or payment data.
- **Submitted is not proof of physical output.** A successful transport is labeled Sent. A failed or interrupted delivery stays Unconfirmed (including a crash-left SENDING record); its reserved portions are not resent automatically. Check the printer and coordinate any missing food/kitchen order manually. Order details → **Kitchen orders** shows pending additions and submission history. There is no automatic retry, offline replay, browser fallback or full-order reprint action.
- Already-submitted portions cannot be removed, reduced below their submitted quantity or customized. Add a separate item for different notes/options. Unsent portions can still be edited, and submitted lines can increase in quantity. Existing paid-order editing restrictions remain unchanged.
- Merge/split is blocked once either order has kitchen submissions. Cancellations, table transfers and order-note changes need manual kitchen coordination; no cancellation/correction kitchen order is generated. There is no preparation-status board, station routing or background dispatch.
- The forward Kitchen Order rename migration preserves saved submissions. Older migration files retain their original names and SQL to preserve migration history.
- Kitchen sends are audited separately and do not increment customer receipt counts. A printing error never retries order creation or discards the saved order.
- **Database update required:** apply pending migrations with `npm run db:deploy` in `backend/`, then regenerate Prisma Client with `npm run prisma:generate` before starting the updated API. No existing order/item/payment is deleted. For orders with earlier untracked full-order kitchen audit entries, current quantities are conservatively treated as submitted to avoid duplicate preparation; verify those legacy orders with the kitchen, since unsent historical additions cannot be reconstructed.

The printer feature uses one migration: `20261120120000_network_printers`. It creates the final printer schema directly, without print-job tables or repair migrations. This consolidated history is for fresh/reset databases or installations that have not applied the earlier printer migrations. Databases that already applied the previous three printer migrations need a separate migration-history reconciliation before using this history; do not simply deploy the rewritten migration or reset a database containing needed data.

---

## 4. Everyday commands

| Task | Backend (`cd backend`) | Frontend (`cd frontend`) |
| ---- | ---------------------- | ------------------------ |
| Dev server | `npm run dev` | `npm run dev` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Lint / fix | `npm run lint` / `npm run lint:fix` | `npm run lint` / `npm run lint:fix` |
| Format | `npm run format` | `npm run format` |
| Production build | `npm run build && npm start` | `npm run build && npm run preview` |
| New migration | `npx prisma migrate dev --name <change>` | — |
| Apply migrations (prod) | `npm run db:deploy` | — |
| Seed | `npm run db:seed` | — |
| Reset dev DB | `npm run db:reset` (drops data, re-applies, re-seeds) | — |
| Browse data | `npm run db:studio` | — |

Lint, type checks, migrations, production builds and manual smoke checks are the verification workflow (see §10).

### Backups

```bash
# Backup (compressed custom format)
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > backup-$(date +%F).dump
# Restore into an empty database
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < backup-YYYY-MM-DD.dump
# Uploaded files
docker run --rm -v cafe-pos_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads-$(date +%F).tgz -C /data .
```

Schedule the database backup daily and copy it off the machine.

---

## 5. Architecture

### Backend (`backend/src`)

A flat MVC layout: one routes file, one controller file and one model file per feature.

```text
app.ts         middleware order: helmet → CORS → request log → body limits → cookies → uploads → rate limit → CSRF → routes → 404 → errors
server.ts      startup, expired-session purge, graceful shutdown (SIGTERM/SIGINT)
config.ts      env validation (zod), logger, permission catalogue
db.ts          shared Prisma client
types.d.ts     Express request augmentation (req.user, req.valid)
middlewares/   auth.ts (authenticate, authorize) · security.ts (CSRF, rate limits) · validate.ts · error.ts
routes/        index.ts mounts /api/v1 and /health · <feature>.routes.ts
controllers/   <feature>.controller.ts — request handling, business rules, transactions, audit logging
models/        <feature>.model.ts — zod schemas, types, Prisma queries/includes, row locks, DTO mappers
lib/           framework-free helpers: api-error, response, pagination, money, time, request,
               audit, session, password, order-math (totals, payment status, item pricing)
```

Features: auth, users (staff), categories, products, variants, addons (add-ons and add-on groups), tables, floors, orders, payments, shifts, customers, inventory-purchases, expenses, reports, settings, audit-logs, uploads.

- **Routes** declare the path, `authorize("<permission>")`, `validate({ params, query, body })` and the controller function. They contain no logic.
- **Controllers** are plain exported async functions. They read `req.valid`, enforce business rules, open transactions, write audit entries and send the response. Orders are split in two: `orders.controller.ts` (create, items, discount, lifecycle, quote) and `orders-table.controller.ts` (table transfer, merge, move items, receipts).
- **Models** hold everything about the data and never touch `req`/`res`. Mappers there guarantee that password hashes and internal fields never leave the API, and that money is serialized as fixed 2-decimal strings.
- **lib/order-math.ts** is the single source of the order money rules (see §6), shared by the order and payment controllers.

### Frontend (`frontend/src`)

```text
app/            providers (QueryClient, toasts), router (lazy routes + guards), layouts, navigation config
components/     ui/ (Button, Dialog, Select, Badge…), forms/, tables/ (server-driven DataTable), feedback/, common/
features/<x>/   api/ (API calls + query-key factory) · hooks/ (TanStack Query) · components/ · pages/ · schemas/ (zod) · types/ · index.ts
lib/            api-client.ts (the one Axios instance), error normalization, formatting, schema helpers
hooks/          useListState (pagination/sort/search/filters), useDebouncedValue
```

- **Server state** lives only in TanStack Query. Each feature owns a key factory (e.g. `orderKeys.detail(id)`), and mutations update or invalidate exactly the related caches. Validation, auth and conflict errors (400/401/403/404/409/422) are never retried.
- **Local state** is limited to UI state. The POS draft cart is a `useReducer`. Once an order is saved, the server copy is the only source of truth.
- **Admin tables** use TanStack Table with `manualPagination`/`manualSorting`/`manualFiltering`. Only the current page is fetched, sort fields are whitelisted server-side, and search is debounced.
- **Every major route is lazy-loaded.**
- **Permissions** come from `/auth/me` and only decide what is *shown*. The API enforces every permission independently.

### Code naming

- Use names that describe the business action or value: `listFloors`, `createFloor`, `tableOccupancyQuery`, `saveFloorMutation`, `selectedTable` and `isFloorDialogOpen`.
- Write `request`, `response`, `transaction` and `queryClient` rather than unexplained abbreviations. Give collection callbacks domain names such as `order`, `table`, `payment` or `product` instead of single letters.
- Use explicit shared types and helpers such as `TransactionClient`, `DatabaseClient`, `OrderTotalsInput` and `roundMoneyToTwoDecimals` instead of `Tx`, `Db`, `CalcInput` or `round2`.
- Distinguish a managed **floor** from **table occupancy** (the live seating layout). Hooks and components should state which one they handle.
- Name components and files after their responsibility, while keeping the feature-first structure. Leave already descriptive names and standard framework APIs alone.
- API routes, JSON fields, database columns, permission names and cache-key values are compatibility contracts. Keep those stable during an internal naming refactor, using explicit property names or destructuring aliases when local variables change.

---

## 6. Business rules

### Pricing and totals (server-side only)

The client sends product, variant and add-on **ids**, quantities and notes. It never sends prices. The server re-validates every selection against the live menu and prices it from the database, using `decimal.js` for all money math and `DECIMAL(12,2)` columns.

```text
line total      = (variant price or base price + Σ add-on prices) × qty
subtotal        = Σ line totals
discount        = % of subtotal, or a fixed amount capped at the subtotal
net             = subtotal − discount
service charge  = net × service rate            (only for the order types configured)
tax base        = taxable share of net (discount pro-rated) + service charge (if taxOnServiceCharge)
tax             = tax base × tax rate           (menu prices are tax-exclusive)
total           = net + service charge + tax + delivery fee   (delivery fee is not taxed)
```

Each component is rounded half-up to 2 dp before summing, so printed lines always add up. Tax and service rates are **snapshotted on the order** when it is created, so later settings changes never rewrite existing orders. The POS cart shows totals from `POST /orders/quote`, which runs exactly the same code.

### Menu rules

- **Pricing mode.** `BASE_PRICE` products are sold at their base price and never take a variant. `VARIANT_REQUIRED` products must have a variant chosen, and the variant's price replaces the base price.
- **Add-on groups** are reusable: single- or multi-select, required or optional, with min/max limits, default choices, and an order that is set per product. The server rejects any add-on that isn't in an active group attached to that product, and any selection that breaks a group's rules.
- **Archiving, not deleting.**
  - Categories, products, variants, add-ons and groups are archived, never deleted.
  - Order lines keep snapshots of names and prices, so receipts never change after menu edits.
  - A category can't be archived while it still contains products; use **Move products** first.
  - Category names are unique (case-insensitive) among non-archived categories, enforced by a partial unique index.

### Order lifecycle

| Status | Meaning |
| ------ | ------- |
| `OPEN` | Being served; items can be changed while unpaid |
| `HELD` | Parked (e.g. customer will pay later); resume to continue. Keeps its table |
| `COMPLETED` | Paid in full (set automatically by the payment that clears the balance), or completed manually with a zero balance |
| `CANCELLED` | Requires `orders:cancel` and a reason; only allowed with no un-refunded payments |
| `MERGED` | Its items were moved into another order; its table was released |

- **Items lock once money is taken.** After the first payment, items, discounts and fees cannot change. Refund the payments to edit. This keeps receipts and payments consistent.
- **Edits re-price at current prices.** Editing a line's quantity or customization prices it at today's menu prices. Untouched lines keep their original snapshot.
- **One active order per table.** A dine-in table can hold at most one open or held order, enforced by a partial unique index plus row locks. Transfers, merges and item moves run in transactions with the affected order rows locked in a stable order.
- **Split bills.** Use split payments, or move items or partial quantities to another open order. Merging combines two unpaid orders.

### Floors and tables

- Open **Tables → Floors** to add, rename, deactivate or reactivate a floor. Owners and managers can manage floors; cashiers only use active seating in the POS.
- Choose a floor when creating or editing a table, or leave it unassigned. Existing table sections are migrated into floor records without deleting tables or orders.
- Renaming a floor updates its tables' section labels. Deactivating a floor hides its tables from the POS without changing each table's own active status; reactivating the floor restores eligible tables.
- A floor cannot be deactivated while any of its tables has an open or held order. Settle or move those orders first.
- Apply the committed migrations and regenerate Prisma Client when updating an existing installation; do not reset or reseed the database.

### Payments, refunds and shifts

- **Payment methods:** cash, card, QR, wallet and other. Card, QR and wallet payments are **recorded, not verified**: no payment provider is integrated, and the UI says so wherever it applies.
- **Split and partial payments** are allowed. A payment cannot exceed the balance due. For cash, the tendered amount can exceed it and the change is computed.
- **Every payment and refund carries an idempotency key.** A retried request returns the original result instead of charging twice. The order row is locked during recording, so concurrent payments cannot over-collect.
- **Payment status** is derived from the amounts, never set by hand:

  | Condition | Payment status |
  | --------- | -------------- |
  | No payment yet | `UNPAID` |
  | Paid less than the total | `PARTIALLY_PAID` |
  | Paid the total | `PAID` |
  | Refunded, but some net payment remains | `PARTIALLY_REFUNDED` |
  | Everything refunded | `REFUNDED` |

  A completed order stays `COMPLETED` after refunds; refunds are reported separately.
- **Refunds** require `payments:refund`, a reason, and an amount no larger than the payment's refundable remainder.
- **Shifts.** Cash payments and cash refunds require the cashier to have an **open shift**. Closing a shift records the counted cash.
  - **Expected cash** = opening cash + cash payments − cash refunds in that shift.
  - **Variance** = counted cash − expected cash.

### Inventory purchases vs operating expenses

- Use **Inventory Purchases** for onions, potatoes, cigarettes, hookah flavour and other purchased items. Record the item, quantity (e.g. 2.5 for food or 5 for cigarettes), cost per quantity, purchase date, payment method and optional vendor, notes and receipt. No separate unit is required.
- The server calculates each purchase total as quantity × cost per quantity, rounded half-up to two decimals. The page shows the total across all matching records, not just the current page, plus an all-time total.
- Use **Expenses** for rent, utilities and other operating costs. Inventory purchases live in a separate table and are not included in operating expense totals.
- Existing expense records are not automatically reclassified or deleted; their descriptions do not reliably identify inventory purchases. Do not record the same purchase on both pages.
- Owners and managers can manage purchases. Cashiers cannot access purchase records.
- To update an existing installation, run `npm run prisma:generate` and `npm run db:deploy` from `backend/`, then restart the backend. Do not reset the database.

### Report definitions

| Metric | Definition |
| ------ | ---------- |
| Gross sales | Σ subtotals of **completed** orders (by completion time), before discounts, tax, service charge and delivery |
| Discounts | Σ order discounts |
| Net sales | Gross sales − discounts |
| Service charges / Tax / Delivery fees | Σ of each component on completed orders |
| Total billed | Net sales + service charges + tax + delivery fees |
| Average order value | Net sales ÷ completed orders |
| Collections | Σ payments recorded in the period (by payment time, any order status) |
| Refunds | Σ refunds issued in the period |
| Net collections | Collections − refunds |
| Expenses | Σ operating expenses whose expense date is in the period |
| Inventory purchases | Σ purchase totals whose purchase date is in the period |
| Revenue (profit/loss report) | Net sales + service charges + delivery fees; excludes tax collected |
| Total costs | Inventory purchases + operating expenses |
| Profit / loss (purchase-based estimate) | Revenue − full recorded refunds − inventory purchases − operating expenses |
| Product / category sales | Σ item line totals (before order-level discounts) |

Sales and refund date ranges are business days in the configured time zone. Purchase and expense dates are recorded calendar dates. The **Profit / Loss** report covers the whole business (all order types).

**This is a purchase-based estimate, not cost-of-goods-sold accounting.** Purchases are deducted in full on their purchase date, including items still unused or unsold. Full recorded refunds are deducted, including any refunded tax, while tax collected is excluded from revenue. Only costs actually entered in the app are included.

---

## 7. Roles and permissions

Routes check **permissions**, defined once in `backend/src/config.ts`, never role names.

| Permission area | Cashier | Manager | Owner |
| --------------- | :-----: | :-----: | :---: |
| POS: create/edit orders, record payments, own shift, customers | ✓ | ✓ | ✓ |
| Discounts | up to *cashier max %* setting | ✓ | ✓ |
| Cancel orders, refunds | | ✓ | ✓ |
| Menu, tables, inventory purchases, expenses, reports, audit log, all shifts | | ✓ | ✓ |
| Staff management | | cashiers only | everyone |
| Business settings | | | ✓ |

**Privilege escalation is blocked server-side:**

- Managers can only create or edit cashiers.
- Nobody can change their own role or deactivate themselves.
- The last active owner cannot be demoted or deactivated.
- Role changes and deactivation sign the user out everywhere.

**Password reset** is admin-initiated. A manager or owner sets a new password and the user's sessions are signed out. The user can sign in directly with that password; further changes in Account settings are optional. No email service is required.

---

## 8. Security

- **Sessions.**
  - Opaque random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` with `COOKIE_SECURE=true`).
  - Only its SHA-256 hash is stored in the database.
  - Sliding expiry; expired sessions are purged hourly.
  - Changing a password signs out the user's other devices.
  - No tokens are kept in `localStorage`, and there is no refresh-token loop.
- **CSRF.** Double-submit cookie: a readable `csrf_token` cookie must be echoed in `X-CSRF-Token` on every non-GET request. Axios does this automatically.
- **Passwords.** bcrypt with cost 12 and a policy of at least 10 characters with letters and digits. Logins for unknown emails take the same time as real ones (timing equalization).
- **Rate limits.**
  - Login: 10 failed attempts per IP + email per 15 minutes.
  - Sensitive staff and refund endpoints: 30 per minute.
  - General API: 600 per minute.
- **Input.**
  - Zod validates params, query strings and bodies.
  - Sort fields are whitelisted.
  - JSON bodies are capped at 200 KB.
  - Uploads accept JPEG/PNG/WebP/PDF only, with magic-byte checks, random file names, `nosniff` and `CSP: default-src 'none'`. SVG is rejected.
- **Errors.** Responses are consistent JSON. Stack traces and database details are never sent in production.
- **Audit log.** Records:
  - logins and login failures;
  - price, product and settings changes;
  - discounts, cancellations, payments and refunds;
  - staff and role changes, password resets;
  - table transfers, merges and receipt reprints;
  - shift open/close.

  Each entry records the actor, IP and safe metadata. Passwords and secrets are redacted from logs.

---

## 9. API reference (`/api/v1`)

**Response shape**

```json
{ "success": true, "message": "Categories retrieved successfully", "data": [], "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 } }
{ "success": false, "message": "Validation failed", "code": "UNPROCESSABLE", "errors": [{ "field": "name", "message": "Category name is required" }] }
```

**Status codes**

| Code | Meaning |
| ---- | ------- |
| 400 | Malformed request |
| 401 | Not signed in |
| 403 | Missing permission or CSRF token |
| 404 | Not found |
| 409 | Business conflict (occupied table, locked order, duplicate…) |
| 413 | Request body too large |
| 422 | Validation failed (with field errors) |
| 429 | Rate limited |
| 500 | Unexpected server error |

**List parameters:** `page`, `limit` (≤ 100), `search`, `sortBy` (whitelisted per resource), `sortOrder` (`asc|desc`), plus resource-specific filters. Date filters use `from`/`to` as `YYYY-MM-DD` business days.

| Area | Endpoints |
| ---- | --------- |
| Health | `GET /health` |
| Auth | `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `POST /auth/change-password` |
| Staff | `GET /users` · `GET /users/options` · `GET /users/:id` · `POST /users` · `PATCH /users/:id` · `POST /users/:id/reset-password` |
| Categories | `GET /categories` · `GET /categories/options` · `GET /categories/:id` · `POST /categories` · `PATCH /categories/:id` · `DELETE /categories/:id` (archive) · `POST /categories/:id/restore` · `POST /categories/:id/move-products` |
| Products | `GET /products` · `GET /products/catalog?orderType=` (POS menu) · `GET /products/:id` · `POST /products` · `PATCH /products/:id` · `DELETE /products/:id` (archive) · `POST /products/:id/restore` |
| Variants | `GET /variants?productId=` · `POST /variants` · `PATCH /variants/:id` · `DELETE /variants/:id` (archive) |
| Add-ons | `GET /addons` · `GET /addons/options` · `POST /addons` · `PATCH /addons/:id` · `DELETE /addons/:id` · `POST /addons/:id/restore` |
| Add-on groups | `GET /addon-groups` · `GET /addon-groups/options` · `GET /addon-groups/:id` · `POST /addon-groups` · `PATCH /addon-groups/:id` · `DELETE /addon-groups/:id` · `POST /addon-groups/:id/restore` |
| Tables | `GET /tables` · `GET /tables/floor` (live occupancy) · `GET /tables/sections` · `POST /tables` · `PATCH /tables/:id` |
| Floors | `GET /floors` · `POST /floors` · `PATCH /floors/:id` (rename or change active status) |
| Orders | `GET /orders` · `GET /orders/active` · `GET /orders/:id` · `POST /orders/quote` · `POST /orders` · `PATCH /orders/:id` · `POST /orders/:id/items` · `PATCH /orders/:id/items/:itemId` · `DELETE /orders/:id/items/:itemId` · `PUT /orders/:id/discount` · `POST /orders/:id/hold` · `POST /orders/:id/resume` · `POST /orders/:id/complete` · `POST /orders/:id/cancel` · `POST /orders/:id/transfer-table` · `POST /orders/:id/merge` · `POST /orders/:id/move-items` · `GET /orders/:id/receipt` · `POST /orders/:id/receipt-prints` |
| Payments | `GET /orders/:id/payments` · `POST /orders/:id/payments` · `GET /payments` · `POST /payments/:id/refunds` |
| Shifts | `GET /shifts/current` · `GET /shifts` · `GET /shifts/:id` · `POST /shifts/open` · `POST /shifts/:id/close` |
| Customers | `GET /customers` · `GET /customers/search?q=` · `GET /customers/:id` · `GET /customers/:id/orders` · `POST /customers` · `PATCH /customers/:id` |
| Expenses | `GET /expenses` · `POST /expenses` · `PATCH /expenses/:id` · `DELETE /expenses/:id` · `GET/POST /expenses/categories` · `PATCH /expenses/categories/:id` |
| Inventory purchases | `GET /inventory-purchases` · `POST /inventory-purchases` · `PATCH /inventory-purchases/:id` · `DELETE /inventory-purchases/:id` |
| Reports | `GET /reports/dashboard` · `GET /reports/sales?groupBy=day\|week\|month` · `GET /reports/profit-loss` · `GET /reports/products` · `GET /reports/payments` · `GET /reports/cashiers` |
| Settings | `GET /settings` · `PATCH /settings` |
| Printers | `GET /printers` · `POST /printers` · `PATCH /printers/:id` · `DELETE /printers/:id` (archive) · `GET /printers/options` · `POST /printers/:id/test` (connection only) · `POST /printers/:id/test-print` (paper test receipt) |
| Direct receipt printing | `POST /orders/:id/print` (order ID; optional `printerId` body field, otherwise uses the default printer) |
| Audit | `GET /audit-logs` · `GET /audit-logs/actions` |
| Uploads | `POST /uploads` (multipart field `file`) |

The exact request schemas and response DTO mappers live in `backend/src/models/*.model.ts`.

Example payloads:

```jsonc
// POST /orders
{ "type": "DINE_IN", "tableId": "…", "guestCount": 2,
  "items": [{ "productId": "…", "variantId": "…", "quantity": 2,
              "addons": [{ "addonGroupId": "…", "addonId": "…" }], "notes": "less sugar" }],
  "discount": { "type": "PERCENTAGE", "value": "5", "reason": "Loyalty" } }

// POST /orders/:id/payments
{ "method": "CASH", "amount": "534.49", "tenderedAmount": "1000.00", "idempotencyKey": "b5c1…" }

// POST /payments/:id/refunds
{ "amount": "100.00", "reason": "Wrong item", "idempotencyKey": "9e0a…" }
```

---

## 10. Verification status

These checks were run on the final code:

- **Backend:** `tsc` strict, ESLint and Prettier are clean. The Prisma migration applied to a fresh database both locally and through the Compose `migrate` service. The seed ran in development and in production mode, including the weak-password refusal.
- **API smoke scripts** covered:
  - auth, CSRF and account password changes;
  - sort whitelisting;
  - variant and add-on rule rejection;
  - server totals (subtotal → service → VAT);
  - table conflicts;
  - cash requiring an open shift;
  - split payments and the idempotent retry;
  - overpayment rejection, refunds and the derived payment status;
  - receipt price snapshots after a price change;
  - cashier discount limits;
  - forbidden cancel/refund/staff actions for cashiers;
  - move-items, merge and table transfer;
  - the category archive guard and report filters.
- **Frontend:** `tsc` strict, ESLint and Prettier are clean, and `vite build` succeeds.
- **Headless Chrome:**
  - Every route renders without runtime errors.
  - A full POS flow passed: dine-in, customization dialog, table prompt, card + cash split payment, change due, receipt.
  - Against the Docker stack: login redirect, POS catalog, SPA refresh, security headers.
- **Docker:** all images build; the stack comes up healthy from an empty volume.

---

## 11. Defaults chosen and known limitations

- **Prices are tax-exclusive.** Tax is added on top. A tax-inclusive mode is not implemented.
- **One business per installation.** Multi-branch support would need a `Branch` model scoped across orders, tables and settings.
- **No payment provider.** Card, QR and wallet payments are only recorded. Reconcile them against terminal or provider statements; shift summaries list them per method for this.
- **Password reset is admin-initiated.** There is no email delivery.
- **Receipts** support direct network printing through the Node backend using `node-thermal-printer`, plus explicit browser printing (`window.print`, 80 mm layout). Direct printing requires a supported Epson-compatible ESC/POS or Star network printer reachable from the backend on TCP 9100; physical paper output cannot be confirmed by the application.
- **Expense dates** are calendar dates. The audit-log page filters by the browser's time zone.
- **Purchase ledger, not stock control.** No remaining quantities, recipes, wastage tracking or cost-of-goods-sold valuation. Profit/loss is the purchase-based estimate described in §6.
