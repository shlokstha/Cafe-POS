# Café POS — Backend

Express 5 + TypeScript + Prisma (PostgreSQL) API served under `/api/v1`. See the [root README](../README.md) for architecture, business rules, the API reference and the Docker setup.

## Setup

```bash
cp ../.env.example ../.env         # if missing; set shared SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD
cp .env.example .env               # DATABASE_URL points at the dev Postgres from docker-compose.dev.yml
npm install
npx prisma migrate dev             # apply migrations + generate client
npm run db:seed                    # owner credentials come from ../.env, shared with production
npm run dev                        # http://localhost:4000/api/v1/health
```

## Scripts

| Script                        | Description                                                    |
| ----------------------------- | -------------------------------------------------------------- |
| `dev`                         | Watch mode via tsx                                             |
| `build` / `start`             | Compile to `dist/` and run it                                  |
| `typecheck`, `lint`, `format` | Quality checks                                                 |
| `db:migrate`                  | Create/apply a migration in development (`prisma migrate dev`) |
| `db:deploy`                   | Apply pending migrations (production)                          |
| `db:seed`                     | Seed settings, owner, and demo data (dev)                      |
| `db:reset`                    | Drop, re-migrate and re-seed the dev database                  |
| `db:studio`                   | Prisma Studio                                                  |

## Floor management

- `GET /api/v1/floors` returns all floors (including inactive ones), ordered by
  `sortOrder`, then `name`, with child `tableCount`. Requires `tables:read`.
- `POST /api/v1/floors` and `PATCH /api/v1/floors/:id` accept `name`, `isActive`
  and `sortOrder`; mutations require `tables:write` and are audited atomically.
- Names are trimmed and case-insensitively unique. Renames cascade to table
  `section` values, preserving existing table/order API compatibility.
- Tables retain `section: string | null` and additionally expose `floorIsActive`.
  New assignments require an existing active floor. Unassigned tables and edits
  retaining an inactive-floor assignment remain supported.
- POS `/tables/floor`, dine-in order creation and table transfers exclude/reject
  inactive floors. Deactivation fails with 409 if any child table has an OPEN or
  HELD order, including inactive tables.
- Floor mutations lock the parent row `FOR UPDATE`; assignments and order
  placement/transfer hold `FOR SHARE` until commit, preventing deactivation races.

## Layout

Each feature is three files with the same name: a model, a controller and a routes file.

```text
src/
├── app.ts, server.ts, config.ts, db.ts, types.d.ts
├── middlewares/   auth (authenticate, authorize) · validate · security (CSRF, rate limits) · error
├── routes/        index.ts mounts every <feature>.routes.ts
├── controllers/   <feature>.controller.ts — one function per endpoint
├── models/        <feature>.model.ts      — what the data looks like
└── lib/
    ├── http.ts         ApiError, currentUser, validBody/Query/Params, sendSuccess/Created/Page
    ├── validation.ts   shared Zod pieces, listQuerySchema, paginate, updateSchema
    ├── audit.ts        audit(req, …) and recordAudit(…)
    ├── order-math.ts   order pricing, totals and payment status (money rules)
    └── money.ts · time.ts · session.ts · password.ts
```

- **Model** — Zod request schemas and their types, Prisma `include` shapes, the `to<Feature>Dto()` response mapper, and queries reused by other features (e.g. `lockOrder`, `getSettings`).
- **Controller** — reads validated input, applies the business rules, runs the Prisma queries (inside `prisma.$transaction` when several writes must succeed together), audits, and sends the response.
- **Routes** — path, permission, validation and controller function. No logic.

## Adding a feature

```ts
// models/suppliers.model.ts
export const createSupplierSchema = z.object({ name: z.string().trim().min(1).max(120) });
export const updateSupplierSchema = updateSchema(createSupplierSchema); // PATCH: fields optional, no defaults
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;

// controllers/suppliers.controller.ts
export async function create(req: Request, res: Response) {
  const input = validBody<CreateSupplierInput>(req);
  const supplier = await prisma.supplier.create({ data: input });
  await audit(req, "supplier.created", "Supplier", supplier.id, { name: supplier.name });
  sendCreated(res, supplier, "Supplier created");
}

// routes/suppliers.routes.ts
supplierRoutes.post(
  "/",
  authorize("menu:write"),
  validate({ body: createSupplierSchema }),
  suppliers.create,
);
```

1. Add permissions to `PERMISSIONS` in `src/config.ts` and every route is checked with `authorize(...)`.
2. Use `updateSchema(createSchema)` for PATCH bodies, never `.partial()` — Zod's `.partial()` still fills in `.default()` values and would silently reset fields the client didn't send.
3. List endpoints use `listQuerySchema(...)`, `paginate(query)` and `sendPage(...)`.
4. Inside a transaction, pass `tx` as the last argument to `audit(...)` so the log rolls back with the change.
5. Mount the router in `src/routes/index.ts` (under `protectedRouter` unless it must work signed out).

## Errors

There is no try/catch in controllers. Throw `ApiError.notFound(...)`, `.conflict(...)`, `.forbidden(...)` etc. anywhere; Express 5 forwards errors from async handlers to `middlewares/error.ts`, which also maps Prisma, upload and JSON-parsing errors, and always replies `{ success: false, message, code?, errors? }`. Validation failures are 422 with a per-field `errors` list.

## Schema changes

Edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name <change>`. Constraints Prisma can't express are hand-written at the end of the init migration:

- partial unique indexes: one active order per table, and unique non-archived category names;
- CHECK constraints on money.

Add new ones to the generated SQL the same way, before applying it.
