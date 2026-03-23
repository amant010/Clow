# ShelfLink — Full Codebase Audit Report

**Auditor:** Claude (Senior Software Architect)
**Date:** March 20, 2026
**Project:** ShelfLink (package name: `clow`)
**Live URL:** https://shelflink.vercel.app
**Codebase version:** Post-commit `cb185d2` with uncommitted UI improvements

---

## Phase 1: ORIENT

### Project Type

B2B SaaS web application — a multi-tenant inventory management and order replenishment platform connecting retail store owners with their CPG (Consumer Packaged Goods) vendors/suppliers.

### Tech Stack

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| Framework | Next.js (App Router) | 14.2.35 | Full-stack SSR + API routes |
| Language | TypeScript | 5.x | Strict mode enabled |
| Database | PostgreSQL | — | Hosted on Supabase |
| ORM | Prisma | 5.22.0 | With directUrl for migrations |
| Auth | NextAuth v5 | 5.0.0-beta.30 | **Beta** — JWT strategy, Credentials provider |
| UI | Tailwind CSS + shadcn/ui | 3.4.1 | HSL-based design tokens |
| Validation | Zod | 4.3.6 | Auth + order schemas |
| Charts | Recharts | 3.8.0 | Dashboard analytics |
| Testing | Vitest + Testing Library | 4.1.0 | Unit + component tests |
| Deployment | Vercel | — | With cron job support |

### Architecture Style

**Monolithic full-stack application** using Next.js App Router conventions. Follows a loosely layered architecture:

- **Presentation layer:** React Server Components + Client Components
- **API layer:** Next.js Route Handlers (REST-style)
- **Business logic:** Inlined in route handlers and utility modules (no formal service layer)
- **Data access:** Prisma ORM direct calls from route handlers
- **Auth middleware:** Edge middleware for route protection + per-handler auth guards

### Major Modules and Components

| Module | Location | Responsibility |
|--------|----------|---------------|
| Auth system | `src/lib/auth.ts`, `src/middleware.ts` | Login, registration, JWT sessions, route protection |
| Auth guard | `src/lib/auth-guard.ts` | Per-route authorization, role checks, store access verification |
| Dashboard | `src/app/(dashboard)/dashboard/` | Role-specific KPI cards, analytics charts |
| Inventory | `src/app/(dashboard)/inventory/`, `src/app/api/inventory/` | Stock tracking, threshold management, search/filter |
| Orders | `src/app/(dashboard)/orders/`, `src/app/api/orders/` | Order creation wizard, status workflow, line items |
| Stores | `src/app/(dashboard)/stores/`, `src/app/api/stores/` | Multi-location management, POS integration |
| Notifications | `src/lib/notifications.ts`, `src/app/api/notifications/` | Event-driven alerts, low-stock cron, 30s polling |
| UI primitives | `src/components/ui/` | 16 shadcn/ui-based components |
| Validators | `src/lib/validators/` | Zod schemas for auth and order inputs |
| Rate limiter | `src/lib/rate-limit.ts` | In-memory token bucket |

### Important Entry Points

1. `src/app/layout.tsx` — Root layout, SessionProvider, Toaster
2. `src/middleware.ts` — Edge middleware; route protection, role gating
3. `src/lib/auth.ts` — NextAuth configuration (providers, callbacks)
4. `src/app/api/*/route.ts` — 15+ REST API endpoints
5. `prisma/schema.prisma` — 9 models defining the full data model
6. `vercel.json` — Cron job for daily low-stock alerts at 08:00 UTC
7. `prisma/seed.ts` — Demo data with 4 users, 3 stores, 20 products

### Key Unknowns and Assumptions

| # | Unknown | Impact |
|---|---------|--------|
| 1 | NextAuth v5 is **beta** — unclear stability guarantees | Auth system reliability |
| 2 | No `.env` in repo; database connection details unknown | Cannot verify DB config |
| 3 | POS integration (`/stores/[storeId]/connect`) appears to be **mocked** — no real Square OAuth flow | Feature completeness |
| 4 | No CI/CD pipeline visible (no GitHub Actions, no test-on-push) | Code quality enforcement |
| 5 | No logging or monitoring infrastructure | Incident response capability |
| 6 | Inventory snapshots created externally (no visible write path in the app) | Data flow gap |
| 7 | `role` field stored as plain `String`, not a Prisma enum | Data integrity |

---

## Phase 2: PLAN

### Audit Plan

| # | Area | Priority | Why It Matters | Key Files |
|---|------|----------|----------------|-----------|
| 1 | Authentication & Authorization | Critical | Single point of trust; beta dependency | `auth.ts`, `middleware.ts`, `auth-guard.ts` |
| 2 | Data Model & Schema Design | Critical | Foundation of all business logic | `schema.prisma`, seed.ts |
| 3 | API Security & Input Validation | Critical | Attack surface; data integrity | All `route.ts` files, validators |
| 4 | Order Lifecycle Flow | High | Core business flow; state machine correctness | `orders/route.ts`, `[orderId]/route.ts` |
| 5 | Inventory Data Flow | High | Core feature; query performance | `inventory/route.ts`, `analytics/route.ts` |
| 6 | Notification System | Medium | Reliability; N+1 query patterns | `notifications.ts`, cron route |
| 7 | Rate Limiting & Abuse Prevention | Medium | Scalability; DDoS surface | `rate-limit.ts` |
| 8 | Frontend Architecture | Medium | Maintainability; UX correctness | Dashboard page, components |
| 9 | Testing Coverage | Medium | Regression safety | All `__tests__/` files |
| 10 | Deployment & Configuration | Medium | Production safety | `vercel.json`, `next.config.mjs`, env vars |

### Flows to Trace End-to-End

1. **User registration** → API → Prisma → Vendor record creation
2. **Login** → Credentials → JWT → Session → Middleware protection
3. **Order creation** → Validation → Store access check → Line item calculation → Notification
4. **Order status change** → Role check → State transition validation → Notification
5. **Low-stock cron** → Product scan → Dedup check → Notification batching
6. **Dashboard analytics** → Auth → Multi-table aggregation → Chart rendering

### Risk Focus Areas

- **Security:** Auth bypass, IDOR, missing authorization on store/order access
- **Data integrity:** Missing enums, float currency, no DB constraints beyond unique
- **Performance:** N+1 queries in notifications, unbounded queries in analytics
- **Coupling:** Business logic embedded in route handlers
- **Scalability:** In-memory rate limiter, polling-based notifications

---

## Phase 3: EXECUTE

### 3.1 Authentication & Authorization

**Auth Configuration** (`src/lib/auth.ts`):

- Uses `Credentials` provider with email/password
- JWT session strategy (stateless, no DB session table)
- Custom JWT callback enriches token with `id`, `role`, `company`
- Custom session callback passes enriched data to client
- `trustHost: true` is set — appropriate for Vercel but skips host validation

**Middleware** (`src/middleware.ts`):

- Protects all non-public routes (public: `/`, `/login`, `/register`)
- Redirects authenticated users away from login/register
- Role-based route gating:
  - `/inventory`, `/orders/new` → VENDOR only
  - `/stores/*/connect` → STORE_OWNER only
- Uses regex for owner-only route matching
- Matcher excludes `/api`, `_next/static`, `_next/image`, `favicon.ico`

**Auth Guard** (`src/lib/auth-guard.ts`):

- `getAuthSession()` — returns session or 401
- `requireRole()` — validates against allowed roles or returns 403
- `checkStoreAccess()` — verifies user has ownership or vendor assignment to a specific store

**Risk: IDOR on Store Access.** The `checkStoreAccess` function exists but is **not called in most API routes**. For example, in `GET /api/orders`, the store filter uses the storeId query parameter but relies on the broader vendorId/ownerId filter rather than explicitly verifying per-store access. If a vendor passes a `storeId` they aren't assigned to alongside a valid `vendorId`, the ORM's `where` clause *happens* to prevent it, but this is defense by coincidence, not by design.

**Risk: Middleware doesn't protect API routes.** The matcher explicitly excludes `/api` paths. API routes rely entirely on `getAuthSession()` calls at the handler level. If a developer forgets to call it, the route is unprotected.

**Risk: NextAuth v5 beta.** Version `5.0.0-beta.30` is pre-release software. Breaking changes, security patches, and API instability are expected. This is the single most critical dependency in the stack.

**Risk: No account lockout.** Failed login attempts are not tracked. No brute-force protection on the login endpoint. Rate limiting only exists on `/api/register`.

### 3.2 Data Model & Schema Design

**Schema analysis** (`prisma/schema.prisma`):

9 models, 10+ relationships, CUID primary keys.

**Observation: Stringly-typed enums.** `User.role`, `Order.status`, and `Notification.type` are all `String` fields with enum values documented only in comments. Prisma supports native enums (`enum Role { VENDOR STORE_OWNER }`) which would provide database-level constraint enforcement. Currently, nothing prevents a record with `role: "ADMIN"` or `status: "GARBAGE"` from being inserted via a Prisma call.

**Observation: Float for currency.** `Product.unitCost`, `Order.totalAmount`, and `OrderLineItem.unitCost`/`lineTotal` all use `Float`. This causes floating-point precision errors in financial calculations. For example, `0.1 + 0.2 = 0.30000000000000004`. The standard approach is `Decimal` (Prisma's `Decimal` type maps to `NUMERIC` in PostgreSQL) or integer cents.

**Observation: No indexes beyond defaults.** The schema has `@unique` constraints (which create indexes) but no explicit `@@index` declarations. Queries that filter by `storeId`, `vendorId`, `status`, `userId`, or `createdAt` would benefit from composite indexes, especially as data grows. Key missing indexes:
- `Order` on `[storeId, status]` and `[vendorId, status]`
- `Notification` on `[userId, read, createdAt]`
- `InventorySnapshot` on `[productId, snapshotAt]`
- `Product` on `[storeId, name]`

**Observation: No soft deletes.** All deletes are hard deletes. `OrderLineItem` has `onDelete: Cascade`, but no other model has cascade or soft-delete behavior. Deleting a `Store` would fail due to FK constraints from `Product`, `Order`, and `VendorStoreAssignment`.

**Observation: Inventory snapshot has no write path.** The `InventorySnapshot` model stores point-in-time quantities, but there is no API endpoint to create snapshots. The seed file creates them, and presumably the POS integration would, but the POS integration is mocked. This means in production, inventory data is either manually seeded or populated through an external process not visible in the codebase.

### 3.3 API Security & Input Validation

**Validation coverage:**

| Endpoint | Validation | Auth Check | Role Check |
|----------|-----------|------------|------------|
| `POST /api/register` | Zod schema + rate limit | N/A (public) | N/A |
| `GET /api/orders` | None (query params) | Yes | Implicit via query |
| `POST /api/orders` | Zod `createOrderSchema` | Yes | VENDOR enforced |
| `PATCH /api/orders/[id]` | Zod `updateOrderSchema` | Yes | Owner/Vendor check |
| `GET /api/inventory` | None (query params) | Yes | Implicit via query |
| `PATCH /api/inventory/[id]` | Manual (threshold check) | Yes | Not verified |
| `POST /api/stores` | Manual (name required) | Yes | STORE_OWNER enforced |
| `GET /api/notifications` | None | Yes | Implicit |
| `GET /api/cron/low-stock` | Bearer token | N/A | N/A |
| `GET /api/dashboard/analytics` | None | Yes | Role-based branching |

**Risk: Missing validation on `PATCH /api/inventory/[productId]`.** This endpoint updates a product's `lowStockThreshold` but does not verify that the requesting user has access to the store that owns the product. Any authenticated user could modify any product's threshold — a clear authorization bypass (IDOR vulnerability).

**Risk: No pagination on `GET /api/orders`.** The endpoint fetches ALL orders matching the filter with no `take` limit. For a vendor or store owner with thousands of orders, this returns an unbounded result set.

**Risk: Unvalidated query parameters.** Several endpoints accept query parameters (`status`, `storeId`, `stockLevel`, `search`) without sanitization or validation. While Prisma prevents SQL injection, passing unexpected values could cause Prisma errors that leak stack traces.

**Risk: `POST /api/stores` has no input length limits.** The `name` and `address` fields accept arbitrarily long strings.

### 3.4 Order Lifecycle Flow

**Creation flow** (`POST /api/orders`):
1. Auth check → must be VENDOR
2. Zod validation of `storeId`, `lineItems[]`, optional `notes`
3. Vendor lookup by `userId`
4. Store assignment verification (vendor must be assigned to store)
5. Product lookup and line total calculation
6. Prisma transaction: create Order + OrderLineItems
7. Notification to store owner

**Status transitions** (`PATCH /api/orders/[orderId]`):
- `PENDING → APPROVED` (STORE_OWNER only)
- `PENDING → REJECTED` (STORE_OWNER only)
- `APPROVED → DELIVERED` (either role)
- All other transitions blocked

**Observation: No database transaction for order creation.** Lines 84-96 in `orders/route.ts` calculate line totals in JS, then create the order. If a product's `unitCost` changes between the `findMany` and the `create`, the calculated totals will be stale. This should be wrapped in a Prisma `$transaction`.

**Observation: `throw new Error` in map callback.** Line 87 throws if a product isn't found, but this is inside a `.map()` call. The error would propagate as an unhandled exception, returning a 500 to the client with no meaningful error message. Should be a validated check before the map.

**Observation: No idempotency.** Duplicate POST requests create duplicate orders. No idempotency key is checked.

### 3.5 Inventory Data Flow

**Read path** (`GET /api/inventory`):
1. Determine accessible store IDs (by ownership or vendor assignment)
2. Query products with latest `inventorySnapshot` (sorted by `snapshotAt desc`, `take: 1`)
3. Map to response DTOs with stock status
4. Apply stock-level filter in JS (not in DB query)
5. Return with counts

**Observation: Post-query filtering.** The `stockLevel` filter is applied in JavaScript after fetching up to 100 products. This means if 100 products are fetched and only 3 are low-stock, the API correctly returns 3 items — but if there are 200 products and items 101-200 are low-stock, they'll be missed because of the `take: 100` limit applied before filtering.

**Observation: N+1 risk in analytics.** The `GET /api/dashboard/analytics` endpoint fetches all products, then for each product accesses `inventorySnapshots` (already included via Prisma include). This is efficient. However, the inventory-by-category calculation iterates all products in JS rather than using a database aggregation. At scale, this becomes a bottleneck.

### 3.6 Notification System

**Event notifications** (`notifications.ts`):
- `createOrderNotification()` — dispatches to the correct recipient based on event type
- Simple, clean implementation — one DB write per notification

**Low-stock cron** (`checkAndCreateLowStockAlerts()`):

**Critical: N+1 query pattern.** Lines 100-129 iterate over every low-stock product and for each one:
1. Queries `vendorStoreAssignment` for that product's store
2. For each assignment, queries `notification` to check for recent alerts
3. Creates individual notifications

For 100 low-stock products across 10 stores with 5 vendors each, this executes up to 100 + (100 × 5) + (100 × 5) = **1,100 database queries** in a single cron run. This should be batched with `findMany` and `createMany`.

**Risk: Deduplication per vendor is too coarse.** The `notifiedVendors` Set uses `${vendorUserId}-${storeId}` as key, but the "recent notification" check queries by `userId` and `type: LOW_STOCK` without filtering by store. A vendor who received a low-stock notification for Store A yesterday won't receive one for Store B today.

### 3.7 Rate Limiting

**Implementation** (`rate-limit.ts`):
- In-memory `Map` with sliding window
- 5-minute cleanup interval via `setInterval`
- Only applied to `POST /api/register` (5 requests per 15 minutes)

**Risk: Serverless incompatibility.** On Vercel, each serverless function invocation may run in a separate instance. The in-memory Map is local to each instance and resets between cold starts. This means rate limiting is effectively non-functional in production — a new instance has an empty Map.

**Risk: No rate limiting on login.** The `/api/auth/[...nextauth]` route has no rate limiting. Brute-force password attacks are unmitigated.

**Risk: `setInterval` in serverless.** The cleanup interval is a memory leak and a conceptual mismatch — serverless functions shouldn't hold persistent timers.

### 3.8 Frontend Architecture

**Strengths:**
- Clean separation between Server Components (data fetching) and Client Components (interactivity)
- Dashboard page uses RSC for initial data load, then client-side chart component fetches analytics
- Consistent use of shadcn/ui primitives across all pages
- Responsive design with mobile navigation
- Skeleton loading states on all data-fetching pages
- Well-designed empty states with CTAs

**Observations:**
- The `Sidebar` component maps icon names from constants to components via a `Record<string, ComponentType>` — functional but fragile if an icon name in constants doesn't match the map
- Notification polling (30s interval) runs on every page via the header's `NotificationBell` — acceptable but not optimal
- No error boundaries beyond the auth layout
- No client-side caching (SWR, React Query) — every page navigation refetches data

### 3.9 Testing Coverage

**Test files found:** 4

| File | What It Tests | Quality |
|------|--------------|---------|
| `validators/__tests__/auth.test.ts` | Login + register Zod schemas | Good — covers valid/invalid cases |
| `validators/__tests__/order.test.ts` | Order creation + update schemas | Good — edge cases covered |
| `inventory/__tests__/stock-level-badge.test.tsx` | Badge rendering by stock status | Basic — 3 cases |
| `orders/__tests__/order-status-badge.test.tsx` | Badge rendering by order status | Basic — 4 cases |

**Risk: No integration tests.** There are zero tests for API route handlers, database operations, middleware behavior, or end-to-end flows. The test suite validates input schemas and UI components but nothing about the business logic or data access layer.

**Risk: No test for auth flow.** The most security-critical code (login, registration, session management, role checks) has zero test coverage.

### 3.10 Deployment & Configuration

**Vercel setup:**
- Build command: `prisma generate && next build`
- Single cron job: `/api/cron/low-stock` daily at 08:00 UTC
- Cron authenticated via `CRON_SECRET` bearer token

**Security headers** (`next.config.mjs`):
- `X-Frame-Options: DENY` — clickjacking protection
- `X-Content-Type-Options: nosniff` — MIME sniffing prevention
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

**Missing:** No `Content-Security-Policy` header. This leaves the application vulnerable to XSS via injected scripts. For a Next.js app, a strict CSP with nonces would be ideal.

**Observation:** The `.env.example` lists 5 required environment variables. The `DIRECT_URL` for Prisma migrations suggests Supabase connection pooling (PgBouncer), which is correct practice.

---

## Phase 4: VERIFY

### Confirmed Findings

| # | Finding | Confidence | Evidence |
|---|---------|-----------|----------|
| 1 | NextAuth v5 beta dependency | High | `package.json` line: `"next-auth": "^5.0.0-beta.30"` |
| 2 | Float used for currency | High | `schema.prisma`: `unitCost Float`, `totalAmount Float`, `lineTotal Float` |
| 3 | No database enums for role/status | High | `schema.prisma`: `role String`, `status String` |
| 4 | IDOR on inventory threshold update | High | `PATCH /api/inventory/[productId]` — no store access check |
| 5 | N+1 in low-stock cron | High | `notifications.ts` lines 100-129 — per-product DB queries in loop |
| 6 | In-memory rate limiter on serverless | High | `rate-limit.ts` uses `Map`; Vercel is serverless |
| 7 | No pagination on orders endpoint | High | `GET /api/orders` has no `take` limit |
| 8 | No integration/API tests | High | Only 4 test files, all unit/component level |
| 9 | Missing CSP header | High | `next.config.mjs` — not present in security headers |
| 10 | No inventory write path | High | No API endpoint creates `InventorySnapshot` records |

### Uncertain Findings

| # | Finding | Confidence | What Would Confirm |
|---|---------|-----------|-------------------|
| 1 | POS integration is fully mocked | Medium | Need to check `stores/[storeId]/connect/route.ts` — appears simulated |
| 2 | Database performance under load | Medium | Need production metrics or load test |
| 3 | JWT token expiry configuration | Medium | NextAuth defaults used; not explicitly configured |

### Contradictions

- **Middleware says `/inventory` is vendor-only**, but `GET /api/inventory` serves both roles (line 19: `STORE_OWNER` branch exists). The middleware restriction on the page route is inconsistent with the API route's dual-role support. Store owners can access inventory data via API but are blocked from the UI page.

### Coverage Gaps

- Could not inspect `stores/[storeId]/connect/route.ts` in detail
- No visibility into production environment variables or database configuration
- No performance profiling data
- No error tracking or logging infrastructure to review

---

## Phase 5: REPORT

### A. Executive Summary

ShelfLink is a well-structured B2B inventory management platform built with a modern Next.js stack. The codebase demonstrates competent TypeScript usage, clean component architecture, and thoughtful role-based access control. The UI is polished with interactive charts, responsive design, and good UX patterns.

However, the audit reveals several risks that should be addressed before scaling: a beta authentication dependency, floating-point currency handling, authorization gaps (IDOR on inventory), an effectively non-functional rate limiter on serverless, N+1 query patterns in the cron job, and zero integration test coverage. None of these are show-stoppers for an early-stage product, but they represent technical debt that compounds with growth.

**Overall code health: B-** — Good architecture and conventions, but with security and data integrity gaps that need attention.

### B. Project Structure

```
src/
├── app/
│   ├── (auth)/               # Public: login, register
│   │   ├── layout.tsx         # Auth layout with error boundary
│   │   ├── login/page.tsx     # LoginForm wrapper
│   │   └── register/page.tsx  # RegisterForm wrapper
│   ├── (dashboard)/           # Protected: all dashboard routes
│   │   ├── layout.tsx         # Sidebar + Header shell
│   │   ├── dashboard/         # Role-specific home with charts
│   │   ├── inventory/         # Stock management
│   │   ├── stores/            # Location management + [storeId]
│   │   ├── orders/            # Order list, detail, creation
│   │   ├── notifications/     # Alert center
│   │   └── settings/          # User profile
│   ├── api/                   # 15+ REST endpoints
│   │   ├── auth/[...nextauth] # NextAuth handler
│   │   ├── register/          # User registration
│   │   ├── orders/            # CRUD + status workflow
│   │   ├── inventory/         # Read + threshold update
│   │   ├── stores/            # CRUD + POS connect
│   │   ├── notifications/     # Read + mark-read
│   │   ├── dashboard/         # Analytics aggregation
│   │   ├── users/             # Profile management
│   │   └── cron/              # Scheduled low-stock check
│   ├── layout.tsx             # Root: SessionProvider, Toaster
│   ├── page.tsx               # Redirect to /dashboard
│   └── globals.css            # Tailwind base + custom utilities
├── components/
│   ├── ui/                    # 16 shadcn/ui primitives
│   ├── layout/                # Sidebar, Header, MobileNav, UserMenu
│   ├── dashboard/             # StatsCard, DashboardCharts, 4 chart components
│   ├── auth/                  # LoginForm, RegisterForm, RoleGate
│   ├── inventory/             # InventoryTable, StockLevelBadge
│   ├── orders/                # OrderStatusBadge
│   ├── stores/                # StoreCard, StoreList, CreateStoreButton, PosConnectWizard
│   └── notifications/         # NotificationBell
├── lib/
│   ├── auth.ts                # NextAuth config
│   ├── auth-guard.ts          # Authorization utilities
│   ├── prisma.ts              # Singleton client
│   ├── constants.ts           # Enums, nav items
│   ├── notifications.ts       # Notification logic + cron handler
│   ├── rate-limit.ts          # In-memory rate limiter
│   ├── utils.ts               # formatCurrency, formatDate, cn()
│   └── validators/            # Zod schemas + tests
├── types/
│   └── next-auth.d.ts         # Session type augmentation
└── middleware.ts               # Route protection + role gating

prisma/
├── schema.prisma              # 9 models, PostgreSQL
├── seed.ts                    # Demo data (4 users, 3 stores, 20 products)
└── migrations/                # Migration history
```

### C. Runtime / Request Flow

**Typical flow: Vendor creates a replenishment order**

```
Browser (POST /orders/new form submit)
  → Next.js Client Component sends fetch("/api/orders", { method: "POST", body })
    → middleware.ts: skipped (API routes excluded from matcher)
    → orders/route.ts POST handler:
      1. getAuthSession() → reads JWT from cookie → returns session
      2. Role check: session.user.role === "VENDOR"
      3. Zod validation: createOrderSchema.safeParse(body)
      4. prisma.vendor.findUnique({ where: { userId } })
      5. prisma.vendorStoreAssignment.findFirst({ vendorId, storeId })
      6. prisma.product.findMany({ where: { id: { in: productIds }, storeId } })
      7. JavaScript: calculate line totals and order total
      8. prisma.order.create({ data: { ...order, lineItems: { create: [...] } } })
      9. createOrderNotification() → prisma.notification.create()
      10. Return 201 with order JSON
  ← Client receives response, redirects to order detail page
```

**Data flow across layers:**

```
Client Component → fetch() → Route Handler → Auth Guard → Prisma → PostgreSQL
                                                ↓
                                          Zod Validator
                                                ↓
                                     Notification Helper → Prisma → PostgreSQL
```

There is no formal service layer — business logic (access checks, calculations, state transitions) lives directly in route handlers.

### D. Core Components

**D1. Authentication System**

- Purpose: User identity, session management, route protection
- Key files: `auth.ts`, `middleware.ts`, `auth-guard.ts`, `types/next-auth.d.ts`
- Dependencies: NextAuth v5 beta, bcryptjs, Prisma
- Risks: Beta dependency; no brute-force protection on login; no password reset; no email verification; JWT doesn't refresh role/company on change (stale until re-login)

**D2. Order Management**

- Purpose: Core business workflow — vendors create, owners approve/reject
- Key files: `api/orders/route.ts`, `api/orders/[orderId]/route.ts`, `validators/order.ts`
- Dependencies: Auth guard, Prisma, notifications
- Risks: No database transaction on creation; `throw` in map callback; no idempotency; no pagination

**D3. Inventory System**

- Purpose: Track stock levels across stores, alert on low stock
- Key files: `api/inventory/route.ts`, `api/inventory/[productId]/route.ts`
- Dependencies: Auth guard, Prisma
- Risks: IDOR on threshold update; no write path for snapshots; post-query filtering causes data loss at scale; store owners blocked from UI page by middleware despite API access

**D4. Notification System**

- Purpose: Alert users about order events and low stock
- Key files: `notifications.ts`, `api/notifications/route.ts`, `api/cron/low-stock/route.ts`
- Dependencies: Prisma, Vercel cron
- Risks: N+1 queries in cron job; dedup logic bug (checks globally, not per-store); polling-based (30s interval)

**D5. Dashboard Analytics**

- Purpose: KPI visualization with interactive charts
- Key files: `api/dashboard/analytics/route.ts`, `components/dashboard/dashboard-charts.tsx`, 4 chart components
- Dependencies: Recharts, Prisma, Auth
- Risks: Unbounded queries (6-month window with no limit); all aggregation in JS, not SQL; no caching

### E. Database / Persistence / Integrations

**Database access:**
- Prisma ORM with singleton pattern (prevents connection leak in dev)
- Direct model access from route handlers (no repository pattern)
- No raw SQL; all queries through Prisma's type-safe query builder
- Connection via `DATABASE_URL` (pooled) and `DIRECT_URL` (migrations)

**Query patterns:**
- Heavy use of `include` for related data (e.g., `inventorySnapshots`, `store`, `vendor`)
- `take: 1` with `orderBy` for "latest snapshot" pattern
- No `.aggregate()` or `.groupBy()` usage — all aggregation in JavaScript
- No database views or stored procedures

**External integrations:**
- **Supabase PostgreSQL** — primary database
- **Vercel Cron** — daily low-stock check at 08:00 UTC
- **Square POS** — mocked OAuth flow (no real integration)

### F. Design Assessment

**Strengths:**
1. Clean, consistent codebase with strong TypeScript usage
2. Well-thought-out dual-role architecture (vendor/owner) with role-specific views
3. Good security headers and auth middleware pattern
4. Polished UI with modern design, loading states, and empty states
5. Zod validation on critical inputs
6. Sensible database schema design with proper relationships
7. Notification system with deduplication attempt
8. Comprehensive seed data for development/demo

**Weaknesses:**
1. No service layer — business logic tightly coupled to HTTP handlers
2. No repository/data access abstraction — Prisma calls scattered across handlers
3. Stringly-typed enums reduce type safety and DB constraint enforcement
4. Float currency will produce rounding errors in financial calculations
5. In-memory rate limiter is incompatible with serverless deployment
6. Post-query filtering in inventory creates silent data loss at pagination boundaries

**Tight Coupling:**
- Route handlers ↔ Prisma (every handler imports and calls Prisma directly)
- Notification logic ↔ order creation (notification is called inline, not via event/queue)
- Dashboard analytics ↔ all business models (single endpoint queries 5+ tables)

**Maintainability Concerns:**
- Adding a new role would require changes across middleware, every API route, every dashboard page, and constants
- Changing the order status workflow requires updating both the API handler and frontend tab filters
- No shared error handling pattern — each route handler has its own try/catch (or doesn't)

**Scalability Concerns:**
- All aggregation is in-memory JavaScript, not database-level SQL
- No caching layer (Redis, Next.js revalidation, or SWR)
- Polling-based notifications (30s interval × concurrent users = load)
- Single-region Vercel deployment (no edge optimization for data routes)
- No database connection pooling limits configured

### G. Risk Register

| # | Risk | Why It Matters | Impact | Suggested Next Step |
|---|------|----------------|--------|-------------------|
| 1 | **NextAuth v5 beta** | Pre-release auth library; breaking changes possible | High — auth is foundational | Monitor NextAuth v5 stable release; pin exact version; have migration plan |
| 2 | **IDOR on inventory update** | Any authenticated user can modify any product's threshold | High — data integrity breach | Add `checkStoreAccess()` call to `PATCH /api/inventory/[productId]` |
| 3 | **Float currency** | Rounding errors in order totals | Medium — financial inaccuracy | Migrate to `Decimal` type or integer cents |
| 4 | **Non-functional rate limiter** | In-memory Map resets on each serverless invocation | Medium — abuse vector | Use Vercel KV, Upstash Redis, or middleware-level rate limiting |
| 5 | **N+1 in cron job** | 1000+ DB queries for moderate inventory | Medium — cron timeout/failure | Batch with `findMany` and `createMany` |
| 6 | **No integration tests** | Business logic changes break silently | Medium — regression risk | Add API route tests with test database |
| 7 | **No pagination on orders** | Unbounded response size | Medium — performance/timeout | Add cursor or offset pagination |
| 8 | **Missing CSP header** | XSS vulnerability surface | Medium — security | Add Content-Security-Policy with nonces |
| 9 | **No inventory write path** | Core feature has no data input mechanism | Medium — feature gap | Build snapshot creation API or complete POS integration |
| 10 | **Stringly-typed enums** | Invalid values can enter database | Low — data integrity | Migrate to Prisma enum types |
| 11 | **No error boundary on dashboard** | Unhandled errors show white screen | Low — UX | Add React error boundaries to dashboard layout |
| 12 | **Middleware vs API inconsistency** | Owners blocked from inventory UI but not API | Low — UX confusion | Align middleware and API role checks |

### H. Recommendations

**Immediate (before next deploy):**
1. Fix IDOR on `PATCH /api/inventory/[productId]` — add store access verification
2. Add `Content-Security-Policy` header to `next.config.mjs`
3. Add pagination to `GET /api/orders` (and `GET /api/inventory` post-filter)
4. Wrap order creation in `prisma.$transaction`

**Medium-term (next 2-4 weeks):**
5. Replace Float with Decimal for all currency fields (requires migration)
6. Convert String enums to Prisma enum types
7. Replace in-memory rate limiter with Upstash Redis or Vercel KV
8. Refactor N+1 in `checkAndCreateLowStockAlerts` to batch queries
9. Add integration tests for all API routes (use Vitest + test database)
10. Add rate limiting to login endpoint
11. Build inventory snapshot creation API endpoint
12. Add React error boundaries

**Long-term (1-3 months):**
13. Extract business logic into a service layer (separate from route handlers)
14. Migrate to NextAuth v5 stable when released (or evaluate alternatives like Lucia)
15. Implement database-level aggregations for analytics (views or raw SQL)
16. Add client-side caching (SWR or React Query) to reduce API calls
17. Consider WebSocket or SSE for real-time notifications (replace polling)
18. Set up CI/CD pipeline with automated tests and lint on push
19. Add structured logging (Pino or Winston) and error tracking (Sentry)
20. Implement proper password reset flow and email verification

### I. Confidence Level

**High confidence:**
- All code-level findings (Float currency, IDOR, N+1, rate limiter, missing tests, stringly-typed enums)
- Schema design observations
- Security header analysis
- Middleware behavior

**Medium confidence:**
- POS integration being fully mocked (inspected partially)
- Performance impact at scale (no production metrics available)
- JWT session expiry behavior (NextAuth defaults not explicitly overridden)

**Unknowns requiring more context:**
- Production database size, query latency, and connection pool health
- Actual traffic patterns and user count
- Whether external tools/scripts create inventory snapshots
- Future roadmap (which informs prioritization of fixes)
- Whether Supabase Row Level Security is configured as an additional layer

---

*End of audit report.*
