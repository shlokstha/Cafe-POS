# Café POS — Frontend

React 19 + Vite + TypeScript SPA. See the [root README](../README.md) for the full picture.

## Setup

```bash
cp .env.example .env
npm install
npm run dev          # http://localhost:5173 — proxies /api and /uploads to the backend on :4000
```

## Scripts

`dev`, `build` (type-check + production bundle), `preview`, `typecheck`, `lint`, `lint:fix`, `format`.

## Conventions

- **One HTTP client:** `src/lib/api-client.ts`. It sends cookies, echoes the CSRF cookie, and normalizes errors to `AppError`. Feature API modules call it through the helpers in `src/lib/http.ts`.
- **Server state only in TanStack Query.** Each feature has a query-key factory in `features/<x>/api`. Mutations invalidate or update related keys. Forms map server `422` field errors with `applyServerErrors`.
- **Feature folders:** `api/`, `hooks/`, `components/`, `pages/` (default-exported, lazy-loaded), `schemas/` (Zod), `types/`, and `index.ts` as the public surface.
- **Admin tables** use `components/tables/DataTable` together with `hooks/use-list-state`. Pagination, sorting and filtering happen on the server.
- **Form fields:**
  - Money is a string, validated with `moneyString()` from `lib/schema.ts` and entered with `MoneyInput`. Formatting is for display only.
  - Integers use `register(name, { valueAsNumber: true })` with `intField()`.
- **Styling** is Tailwind only, built from the primitives in `components/ui`. Icons come from Lucide, toasts from Sonner.
- **The POS** (`features/orders/pages/pos-page.tsx`) prices a draft cart with `POST /orders/quote`. After the order is saved, every change goes straight to the API.
