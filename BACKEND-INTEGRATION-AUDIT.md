# ShelfLink — Backend Integration Readiness Audit
# ShelfLink — Backend Integration Readiness Audit

**Auditor:** Claude (Senior Software Architect & Backend Systems Auditor)
**Date:** March 20, 2026
**Focus:** What is actually integrated versus what is UI theater

---

# Phase 1: ORIENT

## Product Summary

ShelfLink is a B2B inventory management and replenishment ordering platform. Two user roles — **Store Owners** (who manage retail locations) and **Vendors** (CPG suppliers) — interact through a shared system. Vendors see inventory levels at assigned stores, create replenishment orders, and track their status. Owners review and approve/reject those orders, manage store locations, and connect Point-of-Sale systems for inventory sync.

## Tech Stack Summary

| Layer | Technology | Status |
|-------|-----------|--------|
| Frontend | Next.js 14 (App Router), React 18, Tailwind, shadcn/ui | Production-ready |
| Backend | Next.js Route Handlers (REST) | MVP — logic inlined in handlers |
| Database | PostgreSQL via Supabase + Prisma 5.22 | Deployed, schema in use |
| Auth | NextAuth v5 beta.30, JWT, Credentials provider | Functional but beta |
| Validation | Zod schemas (partial coverage) | Exists on auth + orders |
| Background | Vercel Cron (1 job) | Active |
| Deployment | Vercel serverless | Live at shelflink.vercel.app |

## Architecture Summary

Monolithic Next.js application. No service layer — business logic is directly embedded in API route handlers. Data access is Prisma calls scattered across route handlers. No message queues, no event bus, no caching layer, no separate backend service.

## Major Modules

1. **Auth** — Registration, login, JWT sessions, middleware route protection
2. **Stores** — CRUD for locations, vendor assignments, POS connection
3. **Inventory** — Product listing with stock snapshots, threshold management
4. **Orders** — Creation wizard, status workflow (PENDING → APPROVED/REJECTED → DELIVERED)
5. **Notifications** — Event-driven alerts + daily cron for low-stock detection
6. **Dashboard/Analytics** — Role-specific KPI cards + Recharts visualizations
7. **Settings** — User profile management

## Important Entry Points

**API Routes (15 total):**
- `POST /api/register` — User registration
- `[...nextauth]` — Login/session handling
- `GET|POST /api/stores` — List/create stores
- `GET|PATCH /api/stores/[storeId]` — Store detail/update
- `POST /api/stores/[storeId]/connect` — POS connection (MOCKED)
- `GET /api/stores/[storeId]/inventory` — Store-specific inventory
- `GET /api/inventory` — Cross-store inventory
- `PATCH /api/inventory/[productId]` — Threshold update
- `GET|POST /api/orders` — List/create orders
- `GET|PATCH /api/orders/[orderId]` — Order detail/status change
- `GET /api/notifications` — List notifications
- `PATCH /api/notifications/[notificationId]` — Mark read
- `GET|PATCH /api/users/me` — Profile management
- `GET /api/dashboard/analytics` — Chart data aggregation
- `GET /api/cron/low-stock` — Cron job for stock alerts

**Auth:** `src/lib/auth.ts` (NextAuth config), `src/middleware.ts` (route protection)
**Database:** `prisma/schema.prisma` (9 models)
**Background:** `vercel.json` (cron: daily 08:00 UTC)
**Config:** `next.config.mjs` (security headers), `.env` (5 vars)

## Initial Assumptions & Unknowns

| # | Item | Status |
|---|------|--------|
| 1 | POS integration is not a real OAuth flow | **Confirmed** — see connect route |
| 2 | Inventory data has no real-world ingestion path | **Confirmed** — no write API exists |
| 3 | Vendor-store assignments cannot be managed in-app | Unknown — need to verify |
| 4 | No real payment or fulfillment integration | Assumption — no code for either |
| 5 | Analytics data depends entirely on seed/mock data working | Assumption |

---

# Phase 2: PLAN

## Audit Plan

| # | Area | Priority | What I'm Looking For |
|---|------|----------|---------------------|
| 1 | POS Integration | Critical | Is it real or mocked? What does it actually do? |
| 2 | Inventory Write Path | Critical | Can real inventory data enter the system? |
| 3 | Vendor-Store Assignment | Critical | Can vendors be assigned to stores through the app? |
| 4 | Order Lifecycle | High | Is the full flow actually wired end-to-end? |
| 5 | Auth & Session | High | Real or holes? |
| 6 | Notification System | High | Does the cron actually work? Are notifications reliable? |
| 7 | API Completeness | High | Every endpoint: real, partial, or stub? |
| 8 | Database Schema | Medium | Missing constraints, bad types, missing indexes |
| 9 | Frontend-Backend Gaps | Medium | Pages that promise features the backend can't deliver |
| 10 | Operational Readiness | Medium | Rate limiting, logging, error handling, tests |

## End-to-End Flows to Trace

1. **New user signup → first store → first POS connect → first inventory data**
2. **Vendor login → see assigned stores → create order → owner approves**
3. **Low-stock cron triggers → notification created → user sees it**
4. **Dashboard loads → analytics API called → charts render**
5. **Vendor-store assignment → how does it happen?**

## Specific Backend Risks I'm Hunting

- Features that look complete in UI but have no backend persistence
- Simulated/mocked external integrations presented as real
- Missing CRUD operations that make the system a dead-end
- Data that only exists because of seed scripts, not user actions
- Authorization holes

---

# Phase 3: EXECUTE

## A. Frontend ↔ Backend Integration Status

### Fully Connected Pages (UI → API → Database → Response)

| Page | API | Persists Data | Evidence |
|------|-----|:---:|----------|
| Login | `POST /api/auth/[...nextauth]` | Yes (reads) | `auth.ts` authorize function queries `prisma.user` |
| Register | `POST /api/register` | Yes | Creates User + Vendor records, auto-signs in |
| Dashboard | `GET /api/dashboard/analytics` | No (reads) | Aggregates from real Order/Product/Store tables |
| Orders list | `GET /api/orders` | No (reads) | Queries with role-based filtering |
| Order detail | `GET /api/orders/[id]` | No (reads) | Fetches with line items, store, vendor |
| Order creation | `POST /api/orders` | Yes | Creates Order + OrderLineItems + Notification |
| Order status | `PATCH /api/orders/[id]` | Yes | Updates status + creates Notification |
| Inventory list | `GET /api/inventory` | No (reads) | Queries products with latest snapshot |
| Threshold edit | `PATCH /api/inventory/[id]` | Yes | Updates InventorySnapshot.lowStockThreshold |
| Store list | `GET /api/stores` | No (reads) | Role-aware store listing |
| Store create | `POST /api/stores` | Yes | Creates Store record |
| Store detail | `GET /api/stores/[id]` | No (reads) | Includes vendor assignments, counts |
| Notifications | `GET /api/notifications` | No (reads) | Lists user's notifications |
| Mark read | `PATCH /api/notifications/[id]` | Yes | Sets `read: true` |
| Settings | `GET|PATCH /api/users/me` | Yes | Reads and updates name/company |

### Mocked/Simulated Features

| Feature | What UI Shows | What Actually Happens |
|---------|--------------|----------------------|
| **POS Connect** | OAuth-style dialog with "Authorize" button, permissions list, "Connecting..." spinner, success animation, "Inventory data is now syncing" message | **`setTimeout(2000)` fake delay** → API sets `posConnected: true` + inserts **10 hardcoded mock products** with random quantities. No Square OAuth. No real API call. No real sync. |
| **Inventory Sync** | Badge says "SQUARE Connected", inventory shows products | Products are the MOCK_PRODUCTS array from `connect/route.ts`. Data never updates after initial insert. There is **no ongoing sync mechanism** — "syncing" is a lie. |
| **Real-time data** | NotificationBell polls every 30s | Polling, not real-time. Acceptable for MVP, but the "real-time" impression is misleading. |

### Dead-End Features (UI Suggests, Backend Cannot Deliver)

| Feature | The Problem |
|---------|------------|
| **Vendor-Store Assignment** | The `VendorStoreAssignment` model exists. The store detail page *displays* assignments. But **there is no API endpoint to create, update, or delete assignments**. The only way to create them is via `prisma/seed.ts`. A real store owner cannot assign a vendor to their store through the app. |
| **Product Management** | There is no API to create, update, or delete products. Products only enter the system via (a) the mock POS connect route, or (b) the seed script. A store owner cannot add products manually. |
| **Inventory Quantity Updates** | There is no API to update a product's quantity. The `InventorySnapshot` model stores point-in-time quantities, but nothing in the app creates new snapshots. The only threshold update exists. After initial seeding, quantities are frozen forever. |
| **Store Editing** | `PATCH /api/stores/[storeId]` exists and works for name/address, but **there is no UI for it** — the store detail page has no edit form. |
| **Order Editing/Cancellation** | Once created, an order's line items, quantities, and amounts cannot be modified. There is no cancel action. Vendors cannot edit or retract a submitted order. |
| **User Deletion/Deactivation** | No mechanism to deactivate users or close accounts. |

## B. Authentication & Authorization

### What's Real

- **Registration:** Fully wired. Zod validation, bcrypt hashing (10 rounds), duplicate email check, auto-creates Vendor record for VENDOR role, auto-signs in. Rate limited (5 per 15min per IP). **This is properly built.**
- **Login:** Credentials provider, queries user by email, bcrypt.compare, returns enriched JWT. **Works correctly.**
- **Session:** JWT strategy with id, role, company in token. Session callback passes to client. **Functional.**
- **Middleware:** Protects all non-public routes, redirects unauthenticated, role-gates vendor/owner-specific routes. **Correctly implemented.**
- **API Auth Guard:** `getAuthSession()` returns 401 if not logged in. `requireRole()` checks role. `checkStoreAccess()` verifies ownership or assignment.

### What's Broken or Missing

| Issue | Detail | Severity |
|-------|--------|----------|
| **No brute-force protection on login** | `/api/auth/[...nextauth]` has no rate limiting. The rate limiter only covers `/api/register`. | High |
| **In-memory rate limiter is non-functional on Vercel** | `Map` in `rate-limit.ts` resets on every cold start. Vercel serverless = effectively zero rate limiting. | High |
| **Middleware/API role inconsistency** | Middleware blocks STORE_OWNERs from `/inventory` page. But `GET /api/inventory` serves both roles (has a STORE_OWNER branch on line 19). Owners can access data via API but are blocked from the UI. | Medium |
| **IDOR previously existed on inventory threshold — NOW FIXED** | `PATCH /api/inventory/[productId]` now includes `checkStoreAccess()` on line 20. **This was fixed since the last audit.** | Resolved |
| **No password reset flow** | No forgot-password endpoint, no email verification, no token-based reset. | Medium |
| **JWT doesn't refresh on profile change** | If a user updates their name/company via settings, the JWT still has old data until re-login. | Low |
| **No email verification** | Users can register with any email without confirming ownership. | Medium |

## C. Database & Persistence

### Schema Strengths
- Proper CUID primary keys
- Unique constraints on email, SKU+store, vendor+store assignment
- Cascade delete on OrderLineItem → Order
- Relational integrity with foreign keys

### Schema Weaknesses

| Issue | Detail | Impact |
|-------|--------|--------|
| **String enums instead of DB enums** | `User.role`, `Order.status`, `Notification.type` are `String` | Nothing prevents inserting `role: "ADMIN"` or `status: "BANANA"` |
| **Float for currency** | `unitCost`, `totalAmount`, `lineTotal` are all `Float` | `0.1 + 0.2 ≠ 0.3` — rounding errors in financial calculations |
| **No indexes beyond unique constraints** | Missing composite indexes on: `Order(storeId, status)`, `Order(vendorId, createdAt)`, `Notification(userId, read, createdAt)`, `InventorySnapshot(productId, snapshotAt)`, `Product(storeId, name)` | Slow queries at scale |
| **No soft deletes** | All deletes are hard. Deleting a store with products/orders would cascade-fail (no cascade set on Store→Product/Order) | Data loss risk |
| **InventorySnapshot has no write path** | No API creates new snapshots. Only seed + POS mock do. | Core feature is non-functional |
| **VendorStoreAssignment has no write path** | No API for CRUD. Only seed creates assignments. | Multi-tenant relationship management broken |
| **Notification table grows unbounded** | No TTL, no cleanup, no archival | Performance degradation over time |

## D. API Layer — Endpoint-by-Endpoint Verdict

| Endpoint | Validation | Auth | Pagination | Transactions | Verdict |
|----------|:---------:|:----:|:----------:|:------------:|---------|
| `POST /api/register` | Zod ✅ | N/A | N/A | None (should have) | **Production-ready** (minus rate limiter) |
| `GET /api/orders` | None | ✅ | **None** ❌ | N/A | **MVP** — will break at scale |
| `POST /api/orders` | Zod ✅ | ✅ | N/A | **None** ❌ | **MVP** — race condition on prices |
| `GET /api/orders/[id]` | None | ✅ (IDOR check) | N/A | N/A | **Production-ready** |
| `PATCH /api/orders/[id]` | Zod ✅ | ✅ (owner/vendor) | N/A | None | **Production-ready** |
| `GET /api/inventory` | None | ✅ | take:100 (partial) | N/A | **MVP** — post-query filtering loses data |
| `PATCH /api/inventory/[id]` | Manual ✅ | ✅ (fixed) | N/A | None | **Production-ready** |
| `GET /api/stores` | None | ✅ | **None** ❌ | N/A | **MVP** |
| `POST /api/stores` | Manual (name only) | ✅ | N/A | None | **MVP** — no length limits |
| `GET /api/stores/[id]` | None | ✅ (access check) | N/A | N/A | **Production-ready** |
| `PATCH /api/stores/[id]` | None | ✅ | N/A | None | **MVP** — no validation |
| `POST /api/stores/[id]/connect` | None | ✅ | N/A | None ❌ | **MOCK** — not a real integration |
| `GET /api/stores/[id]/inventory` | None | ✅ (access check) | **None** ❌ | N/A | **MVP** |
| `GET /api/notifications` | None | ✅ | limit param | N/A | **Acceptable** |
| `PATCH /api/notifications/[id]` | None | ✅ | N/A | None | **Acceptable** |
| `GET|PATCH /api/users/me` | Manual | ✅ | N/A | None | **Acceptable** |
| `GET /api/dashboard/analytics` | None | ✅ | N/A | N/A | **MVP** — all aggregation in JS |
| `GET /api/cron/low-stock` | Bearer token | ✅ | N/A | None | **MVP** — N+1 queries |

## E. Business Flows — End-to-End Trace

### Flow 1: New Store Owner Onboarding

```
Register → ✅ REAL (User + Vendor created)
Create first store → ✅ REAL (Store created in DB)
Connect POS → ⚠️ MOCKED (fake OAuth, inserts 10 hardcoded products)
See inventory → ✅ REAL (reads mock products from DB)
Get orders → ❌ DEAD END (no vendors are assigned to this store)
```

**Verdict:** The onboarding funnel hits a wall. After POS connect, the store has products but **no way to assign vendors**. Without vendor assignments, no vendor can see the store, no vendor can create orders, and the entire order workflow is inaccessible. The only way to set up vendor assignments is via direct database manipulation or the seed script.

### Flow 2: Vendor Creates and Tracks an Order

```
Vendor logs in → ✅ REAL
See assigned stores → ✅ REAL (if assignments exist in DB)
Fetch store inventory → ✅ REAL
Select products, set quantities → ✅ REAL (client-side)
Submit order → ✅ REAL (Order + LineItems created, notification sent)
Track order status → ✅ REAL (reads from DB)
Owner approves → ✅ REAL (status updated, notification sent)
Owner marks delivered → ✅ REAL
```

**Verdict: This is the best-integrated flow in the system.** If vendor-store assignments exist (from seed data), the entire order lifecycle works end-to-end. The weak point is that assignments cannot be created in-app.

### Flow 3: Low-Stock Alerting

```
Cron fires daily at 08:00 UTC → ✅ REAL (Vercel cron hits /api/cron/low-stock)
Bearer token auth → ✅ REAL
Scan all products with snapshots → ✅ REAL
Find low-stock items → ✅ REAL
Check for recent notifications (dedup) → ⚠️ BUGGY (checks globally, not per-store)
Create notifications → ✅ REAL
User sees notification → ✅ REAL (polling every 30s)
```

**Verdict: Mostly works, but has an N+1 query pattern** (per-product loop with DB queries inside) and a dedup bug where a low-stock notification for Store A blocks Store B's notification for the same vendor.

### Flow 4: Dashboard Analytics

```
Page loads → ✅ REAL (RSC fetches KPI stats from DB)
Client fetches /api/dashboard/analytics → ✅ REAL
6-month revenue aggregation → ✅ REAL (but computed in JS, not SQL)
Order status distribution → ✅ REAL
Weekly volume → ✅ REAL
Inventory health → ✅ REAL
Charts render → ✅ REAL
```

**Verdict: Fully integrated.** The data is real. Performance concern: all aggregation happens in JavaScript, not database-level SQL. No caching.

### Flow 5: POS Integration

```
User clicks "Connect Square POS" → UI shows OAuth-style dialog
User clicks "Authorize" → setTimeout(2000) simulates delay
API called → sets posConnected=true, inserts 10 MOCK_PRODUCTS
UI shows "Connected Successfully! Inventory data is now syncing" → LIE
No real Square API call ever happens → NO EXTERNAL INTEGRATION
Products are hardcoded in route.ts → STATIC, NEVER UPDATE
```

**Verdict: 100% mocked.** The POS integration is the single biggest case of fake completeness in the application. The UI presents a convincing OAuth flow with permission scopes, a connecting spinner, and a success message claiming "Inventory data is now syncing." In reality:
- No OAuth redirect to Square
- No Square API credentials or SDK
- No Square webhook listener
- No inventory sync mechanism
- Products are hardcoded arrays that never change
- The "syncing" claim is entirely false

### Flow 6: Vendor-Store Relationship Management

```
Store owner wants to invite a vendor → ❌ NO UI FOR THIS
Store owner wants to assign vendor to store → ❌ NO API FOR THIS
Vendor wants to request access to a store → ❌ NO MECHANISM
Only path: direct database INSERT into VendorStoreAssignment → ❌ NOT USER-ACCESSIBLE
```

**Verdict: Completely missing.** This is the most critical missing backend feature. Without it, the system cannot function beyond seed data. No new vendor-store relationships can be created through the application.

## F. Operational Readiness

| Area | Status | Detail |
|------|--------|--------|
| Rate limiting | ❌ Non-functional | In-memory Map resets on serverless cold starts |
| Logging | ❌ Absent | Single `console.error` in register route. No structured logging. |
| Error monitoring | ❌ Absent | No Sentry, no error tracking service |
| APM / Metrics | ❌ Absent | No performance monitoring |
| Background jobs | ⚠️ Basic | One cron job with N+1 pattern |
| Security headers | ✅ Good | HSTS, X-Frame-Options, nosniff, permissions-policy. Missing CSP. |
| CSRF | ✅ Handled | NextAuth + SameSite cookies |
| SQL injection | ✅ Protected | Prisma parameterized queries |
| Test coverage | ❌ Minimal | 4 test files: 2 Zod schema tests, 2 component badge tests. Zero API/integration tests. |
| CI/CD | ❌ Absent | No pipeline, no automated checks on deploy |
| Database backups | Unknown | Depends on Supabase configuration (not visible in codebase) |
| Connection pooling | ✅ Handled | Prisma singleton + Supabase PgBouncer via DIRECT_URL |

**What breaks first under real traffic:** The orders list endpoint (`GET /api/orders`) returns ALL matching orders with no pagination. A vendor with 10,000 orders would trigger a timeout or OOM.

---

# Phase 4: VERIFY

## Confirmed Findings (High Confidence, Code-Verified)

| # | Finding | Evidence |
|---|---------|----------|
| 1 | POS integration is 100% mocked | `connect/route.ts` lines 5-16: hardcoded `MOCK_PRODUCTS` array. Line 48: `for` loop inserts them. No Square SDK import, no OAuth redirect, no external HTTP call. |
| 2 | No vendor-store assignment API | Grep for `vendorStoreAssignment.create` finds only `prisma/seed.ts`. No route handler creates assignments. |
| 3 | No product management API | Grep for `product.create` finds only `connect/route.ts` (mock) and `seed.ts`. No CRUD route for products. |
| 4 | No inventory quantity write path | Grep for `inventorySnapshot.create` finds only `connect/route.ts` (mock) and `seed.ts`. No route handler creates snapshots. |
| 5 | Float used for all currency | `schema.prisma` lines: `unitCost Float`, `totalAmount Float`, `lineTotal Float` |
| 6 | String enums, no DB enforcement | `schema.prisma`: `role String`, `status String @default("PENDING")`, `type String` |
| 7 | Orders have no pagination | `GET /api/orders` route.ts line 32-41: `findMany` with no `take` or `skip` |
| 8 | Order creation has no transaction | `POST /api/orders` route.ts lines 78-111: separate `findMany` then `create`, no `$transaction` |
| 9 | Rate limiter uses in-memory Map | `rate-limit.ts` line 1: `const rateMap = new Map()` |
| 10 | N+1 in cron job | `notifications.ts` lines 100-129: `for` loop with per-item `findMany` and `findFirst` |
| 11 | IDOR on inventory threshold is FIXED | `inventory/[productId]/route.ts` line 20: `checkStoreAccess()` is now called |
| 12 | Middleware blocks owners from inventory UI | `middleware.ts` line 28: `pathname === "/inventory"` checks `userRole !== "VENDOR"` |

## Uncertain Findings

| # | Finding | Why Uncertain |
|---|---------|---------------|
| 1 | JWT session expiry behavior | NextAuth defaults not explicitly configured — need to check NextAuth v5 beta defaults |
| 2 | Supabase RLS as additional security layer | Can't inspect Supabase dashboard from codebase alone |
| 3 | Whether webhook/cron runs reliably | Vercel cron reliability depends on plan tier |

## Contradictions

1. **Inventory page access:** Middleware blocks owners from `/inventory` (line 28), but `GET /api/inventory` (line 19) has a `STORE_OWNER` branch that works fine. The backend supports both roles; the frontend arbitrarily blocks one.

2. **"Inventory syncing" claim:** POS connect success UI says "Inventory data is now syncing for {storeName}" (`pos-connect-wizard.tsx` line 75). The backend inserts static data once and never syncs again. The claim directly contradicts backend behavior.

3. **Store detail shows vendor assignments:** `stores/[storeId]/page.tsx` displays assigned vendors (lines 93-108). But there is no way to create these assignments through the application — only via seed data.

---

# Phase 5: REPORT

## A. Executive Summary

ShelfLink is a **UI-complete, backend-partial MVP**. The frontend is polished — it has modern design, interactive charts, loading skeletons, empty states, responsive layout, and smooth workflows. From a demo perspective, it looks like a complete product.

**However, the backend integration tells a different story.** Of the system's major capabilities:

- **Order management** is the only fully end-to-end flow
- **POS integration is entirely faked** — a hardcoded array masquerading as a Square OAuth connection
- **Three critical management features are missing** — product CRUD, inventory quantity updates, and vendor-store assignment management
- **The system cannot function beyond seed data** without direct database manipulation

The backend integration maturity is approximately **40-50%**. What exists is competently built (proper auth, role checks, Zod validation, notification system), but large sections of the business workflow have no backend support.

## B. What Is Actually Integrated (End-to-End)

These flows work from UI through API to database and back:

1. **User registration** — Form → Zod validation → bcrypt hash → Prisma create User + Vendor → auto-signin
2. **User login** — Form → NextAuth Credentials → bcrypt compare → JWT session → middleware protection
3. **Store creation** — Dialog → API → Prisma create → list refresh
4. **Order creation** — 3-step wizard → store selection → inventory fetch → product selection → API POST → Order + LineItems + Notification created
5. **Order status management** — Detail page → PATCH → status transition validation → Notification created
6. **Inventory threshold editing** — Inline edit → PATCH → snapshot updated → low-stock notification if applicable
7. **Notification system** — Events create notifications → 30s polling → dropdown display → mark-as-read
8. **Dashboard analytics** — Real data aggregated from Order/Product/Store tables → Recharts renders
9. **Profile management** — Settings form → PATCH /api/users/me → User updated
10. **Low-stock cron** — Vercel cron → bearer auth → scan products → create grouped notifications

## C. What Is Partially Integrated

| Feature | What Works | What's Missing |
|---------|-----------|----------------|
| **Store management** | Create + read + POS connect works | No UI for edit (API exists). No delete. No archive. |
| **Inventory browsing** | Reading and searching works for both roles | Store owners blocked from UI page by middleware despite API access working |
| **Order listing** | Filtering by status works, detail view works | No pagination — unbounded result set. No search by date/vendor/store. |
| **Inventory threshold** | Update works, triggers notification | Only threshold can be changed. Quantity is frozen after initial seed. |

## D. What Is Mocked, Simulated, or Placeholder

### 1. POS Integration — FULLY MOCKED

**What the user sees:** A professional OAuth-style dialog listing Square permissions ("Read inventory levels", "Read product catalog", "Read sales data"), a "Connecting..." spinner, and a success message: "Connected Successfully! Inventory data is now syncing."

**What actually happens:** A 2-second `setTimeout`, then an API call that sets a boolean flag and inserts 10 hardcoded products (`Cola Classic 12-pack`, `Potato Chips Family Size`, etc.) with fixed quantities. Zero interaction with Square's API. The products are defined as a constant array in `connect/route.ts` lines 5-16.

**What's needed for real:** Square OAuth app registration, OAuth redirect flow, access token storage, Square Inventory API polling or webhook setup, product mapping logic, periodic sync job.

### 2. Vendor-Store Assignments — NOT IMPLEMENTED

**What the user sees:** Store detail page shows "Assigned Vendors" section with vendor names.

**What actually exists:** Read-only display of data that can only be created via seed script or direct DB insert. No invitation flow, no request mechanism, no assignment UI, no API endpoint for CRUD.

### 3. Product Management — NOT IMPLEMENTED

**What the user sees:** Products appear in inventory tables with names, SKUs, categories, costs.

**What actually exists:** Products can only be created via POS connect mock (10 fixed items) or seed script. No UI or API to add, edit, or remove products.

### 4. Inventory Quantity Tracking — NOT IMPLEMENTED

**What the user sees:** Current stock quantities displayed with Low/In-Stock/Out badges.

**What actually exists:** Quantities frozen at seed/mock values. No API to record sales, returns, adjustments, or new shipments. The `InventorySnapshot` model supports time-series tracking, but nothing creates new snapshots after initial population.

## E. Backend Architecture Assessment

### Auth Design — B+
Well-implemented for an MVP. Credentials provider with bcrypt, JWT sessions, role-based middleware, `checkStoreAccess` guard. Weaknesses: beta NextAuth dependency, no brute-force protection on login, non-functional rate limiter on serverless, no password reset.

### API Design — C+
Functional for core flows but inconsistent. Some endpoints have Zod validation (register, orders); most don't. No shared error handling pattern. No pagination standard. No API versioning. Missing endpoints for three critical resources (products, inventory snapshots, vendor assignments).

### Data Model Quality — B-
Well-structured relationships with proper foreign keys and unique constraints. However: Float for currency, String for enums, missing composite indexes, no soft deletes, no audit trail, no data archival strategy.

### Business Logic Placement — C
All logic lives in route handlers. No service layer, no repository pattern, no shared domain logic. Order creation validation, price calculation, and notification dispatch all happen in a single handler function. This makes testing, reuse, and refactoring difficult.

### Integration Patterns — D
The only external integration (POS) is completely faked. No webhook infrastructure, no queue-based processing, no retry logic, no idempotency. The notification system is tightly coupled (synchronous inline calls, not events).

### Scalability Limitations — C-
In-memory rate limiter. No caching. No pagination on key endpoints. All aggregation in JavaScript. Polling-based notifications (30s × concurrent users). N+1 in cron job. No database indexes beyond unique constraints.

## F. Risk Register

| # | Issue | Why It Matters | Severity | Next Backend Step |
|---|-------|----------------|----------|-------------------|
| 1 | **No vendor-store assignment CRUD** | System cannot create new business relationships. Without this, no new vendor can work with any store. The entire multi-tenant model breaks. | **Critical** | Build `POST/DELETE /api/stores/[storeId]/vendors` endpoints + invitation UI |
| 2 | **No product management API** | Store owners cannot add their own products. The catalog is frozen at mock data. | **Critical** | Build CRUD endpoints for products under stores |
| 3 | **No inventory quantity updates** | Core value proposition (inventory tracking) is non-functional. Quantities never change. | **Critical** | Build `POST /api/inventory/snapshots` for manual adjustments + webhook endpoint for POS sync |
| 4 | **POS integration is fake** | The primary data ingestion path is a lie. No real inventory data can enter the system. | **Critical** | Implement real Square OAuth + Inventory API integration |
| 5 | **Float currency** | Financial calculations produce rounding errors. `$4.99 × 3 = $14.969999...` | **High** | Migrate to `Decimal` type or integer cents |
| 6 | **Non-functional rate limiter** | Brute-force attacks on login unmitigated. Registration "rate limit" doesn't work on Vercel. | **High** | Replace with Upstash Redis or Vercel KV |
| 7 | **No pagination on orders** | Unbounded queries will timeout or OOM with moderate data volume. | **High** | Add cursor-based pagination to all list endpoints |
| 8 | **Order creation race condition** | Product prices can change between lookup and insert (no `$transaction`). | **High** | Wrap in `prisma.$transaction` |
| 9 | **N+1 in low-stock cron** | Can execute 1000+ DB queries for moderate inventory. Cron may timeout. | **Medium** | Batch with `findMany` + `createMany` |
| 10 | **No integration/API tests** | Every backend change is a regression risk. | **Medium** | Add Vitest API tests with test database |
| 11 | **String enums in database** | Invalid values can be inserted. No constraint enforcement. | **Medium** | Migrate to Prisma enum types |
| 12 | **No logging or monitoring** | No visibility into production errors, performance, or usage. | **Medium** | Add Pino structured logging + Sentry error tracking |
| 13 | **NextAuth v5 beta** | Pre-release auth library; breaking changes expected. | **Medium** | Monitor stable release; pin exact version |
| 14 | **Missing CSP header** | XSS attack surface open. | **Medium** | Add Content-Security-Policy to next.config.mjs |
| 15 | **Middleware blocks owners from inventory** | Contradicts API capability; confusing UX. | **Low** | Remove the VENDOR-only restriction from middleware |

## G. What Must Be Built Next (Priority Order)

### Tier 1: System Cannot Function Without These

1. **Vendor-Store Assignment Management**
   - `POST /api/stores/[storeId]/vendors` — Assign vendor to store
   - `DELETE /api/stores/[storeId]/vendors/[vendorId]` — Remove assignment
   - UI: Invitation flow or assignment dialog on store detail page
   - *Without this, no new vendor-store relationships can form*

2. **Product Management CRUD**
   - `POST /api/stores/[storeId]/products` — Add product
   - `PATCH /api/products/[id]` — Edit product
   - `DELETE /api/products/[id]` — Remove product
   - UI: Product management page within store detail
   - *Without this, the catalog is frozen at mock data*

3. **Inventory Quantity Management**
   - `POST /api/inventory/[productId]/snapshots` — Record quantity change (adjustment, count, receipt)
   - UI: Manual stock adjustment form
   - *Without this, the core value proposition doesn't work*

### Tier 2: Required for Real-World Use

4. **Real POS Integration** (Square OAuth + Inventory API)
5. **Pagination** on all list endpoints
6. **Database transaction** on order creation
7. **Redis-based rate limiting** (Upstash)
8. **Float → Decimal migration** for currency
9. **String → Enum migration** for roles/statuses
10. **Database indexes** on frequently queried columns

### Tier 3: Production Readiness

11. **Integration test suite** for all API routes
12. **Structured logging** (Pino) + error tracking (Sentry)
13. **Password reset flow**
14. **CI/CD pipeline** with automated tests
15. **Content-Security-Policy header**

## H. Confidence Level

### High Confidence (code-verified)
- POS integration is 100% mocked (hardcoded array, setTimeout, no external call)
- Vendor-store assignment has zero CRUD endpoints
- Product management has zero CRUD endpoints
- Inventory quantity tracking has no write path
- Order lifecycle is fully integrated end-to-end
- Auth system is functional but has the specific gaps listed
- Rate limiter is non-functional on serverless
- Float currency will produce rounding errors

### Medium Confidence (inferred from code patterns)
- System will hit performance issues around 1,000-5,000 orders (no pagination)
- Cron job will timeout around 500+ low-stock products (N+1 pattern)
- JWT session doesn't refresh role/company on profile update (NextAuth v5 beta behavior)

### Unknowns
- Supabase-level security configuration (RLS policies, backup schedule)
- Vercel plan tier (affects cron reliability, function timeout limits)
- Whether any external scripts/tools create data outside the app
- Production traffic patterns and actual data volumes
- Whether Square has been contacted about a real integration partnership
