# ShelfLink — Backend Integration Execution Plan

**Author:** Claude (Senior Backend Architect)
**Date:** March 21, 2026
**Scope:** 4–8 week roadmap to move from UI-complete MVP to backend-integrated production system
**Source of Truth:** Backend Integration Readiness Audit (March 20, 2026)

---

# Phase 1: ORIENT — Audit Summary

## What Is Fully Integrated
- User registration (Zod + bcrypt + Prisma + auto-signin)
- User login (NextAuth Credentials + JWT)
- Route protection (middleware + auth guard + checkStoreAccess)
- Order creation (3-step wizard → API → Order + LineItems + Notification)
- Order status workflow (PENDING → APPROVED/REJECTED → DELIVERED with role enforcement)
- Inventory reading (cross-store + store-specific with search/filter)
- Inventory threshold editing (with access check + low-stock notification trigger)
- Notification system (event-driven creation + 30s polling + mark-as-read)
- Dashboard analytics (real aggregation from Order/Product/Store tables)
- Low-stock cron (daily scan + dedup + grouped notifications)
- Profile management (read + update name/company)

## What Is Partially Integrated
- Store management: create + read works; edit API exists but no UI; no delete
- Orders list: works but no pagination, no date/vendor search
- Inventory browsing: middleware blocks STORE_OWNER from UI page despite API supporting both roles

## What Is Mocked
- **POS integration:** `setTimeout(2000)` + 10 hardcoded products. No Square OAuth, no API call, no sync. UI claims "Inventory data is now syncing" — false.

## What Is Missing Entirely
- **Vendor-store assignment CRUD** — no API, no UI. Only seeded.
- **Product management CRUD** — no API to create/edit/delete products
- **Inventory quantity write path** — no API to record stock changes. Quantities frozen at seed values.
- Password reset, email verification
- Integration tests
- Logging, monitoring, error tracking

## Business-Critical Blockers

| # | Blocker | Why It's Fatal |
|---|---------|---------------|
| 1 | No vendor-store assignment management | No new vendor can be connected to any store. The multi-tenant model is broken. |
| 2 | No product management | Store catalog is frozen at mock/seed data. No user can add real products. |
| 3 | No inventory quantity updates | Core value proposition (inventory tracking) is non-functional. Stock never changes. |
| 4 | POS is entirely fake | Primary data ingestion path is a lie. Real inventory cannot enter the system. |

Without fixing 1-3, the app is a demo. Fixing 4 is needed for the product's stated purpose, but the system can function with manual data entry if 1-3 are built.

---

# Phase 2: PLAN — Phased Build Order

## Tier 1: System Cannot Function Without (Weeks 1-2)

| # | Workstream | Goal | Dependencies |
|---|-----------|------|-------------|
| 1A | Vendor-Store Assignment CRUD | Allow owners to assign/remove vendors from stores | Schema migration (add status/invitation fields) |
| 1B | Product Management CRUD | Allow owners/vendors to manage store product catalogs | None |
| 1C | Inventory Quantity Write Path | Allow recording stock adjustments, receipts, and counts | Depends on 1B (products must exist) |

## Tier 2: Required for Real-World Use (Weeks 3-5)

| # | Workstream | Goal | Dependencies |
|---|-----------|------|-------------|
| 2A | Real POS Integration (Square) | Replace mock with real OAuth + inventory sync | Square developer account, 1B + 1C built |
| 2B | Order Flow Hardening | Pagination, transactions, cancellation, idempotency | None |
| 2C | Schema Hardening | Enums, Decimal currency, indexes, soft deletes | Prisma migration |
| 2D | Middleware Fix | Remove STORE_OWNER block from inventory page | Trivial — 1 line change |

## Tier 3: Production Hardening (Weeks 6-8)

| # | Workstream | Goal | Dependencies |
|---|-----------|------|-------------|
| 3A | Auth & Security Hardening | Rate limiting, password reset, email verification, CSP | Redis/Upstash for rate limiter |
| 3B | Integration Test Suite | API-level tests for all routes | Test database setup |
| 3C | Operational Readiness | Logging, monitoring, cron reliability, caching | Sentry, Pino, Upstash |

---

# Phase 3: EXECUTE — Detailed Integration Blueprints

## A. Vendor-Store Assignment Integration

### The Problem
The `VendorStoreAssignment` table exists and is read by the store detail page, but there is no API to create, update, or delete assignments. The only way to create them is via `prisma/seed.ts`.

### Schema Changes

```prisma
// Add to VendorStoreAssignment model:
model VendorStoreAssignment {
  id         String   @id @default(cuid())
  vendorId   String
  storeId    String
  status     String   @default("ACTIVE")  // NEW: ACTIVE, REVOKED
  invitedBy  String?                       // NEW: userId who created assignment
  assignedAt DateTime @default(now())

  vendor Vendor @relation(fields: [vendorId], references: [id])
  store  Store  @relation(fields: [storeId], references: [id])

  @@unique([vendorId, storeId])
  @@index([storeId, status])               // NEW: index for lookups
}
```

### API Endpoints

**`GET /api/stores/[storeId]/vendors`** — List assigned vendors
- Auth: owner or assigned vendor
- Returns: vendor list with assignment status

**`POST /api/stores/[storeId]/vendors`** — Assign a vendor to store
- Auth: STORE_OWNER who owns the store
- Body: `{ vendorId: string }` or `{ vendorEmail: string }` (lookup by email)
- Validation: check vendor exists, check not already assigned, check store ownership
- Side effect: create notification for vendor ("You've been assigned to {store}")
- Response: 201 with assignment record

**`DELETE /api/stores/[storeId]/vendors/[vendorId]`** — Remove vendor from store
- Auth: STORE_OWNER who owns the store
- Validation: check assignment exists, check no pending orders from this vendor
- Side effect: set status to REVOKED (soft delete, not hard delete)
- Response: 200

### Authorization Rules
- Only the store owner can assign or remove vendors
- Vendors can view their own assignments but not modify them
- Removing a vendor with pending orders should be blocked or warned

### Frontend Changes
- **Store detail page (`stores/[storeId]/page.tsx`):** Add "Manage Vendors" section with:
  - Vendor search/select dropdown (query `/api/vendors/search?q=`)
  - "Assign" button
  - List of current assignments with "Remove" button
- **New endpoint needed:** `GET /api/vendors/search?q=` — search vendors by company name or email (for the assignment dialog)

### Edge Cases
- Vendor already assigned → return 409 Conflict
- Vendor doesn't exist → return 404
- Remove vendor with pending orders → return 400 with explanation, or warn and soft-revoke
- Self-assignment prevention → owner can't assign themselves as vendor

### Notifications
- On assignment: notify vendor → "You've been assigned to {storeName} by {ownerName}"
- On removal: notify vendor → "Your access to {storeName} has been revoked"

### Testing
- Test: owner can assign vendor to own store
- Test: owner cannot assign vendor to someone else's store
- Test: vendor cannot assign themselves
- Test: duplicate assignment returns 409
- Test: remove vendor soft-deletes
- Test: notification created on assign/remove

---

## B. Product Management Integration

### The Problem
Products can only enter the system via the mocked POS connect route (10 hardcoded items) or `seed.ts`. No CRUD API exists.

### API Endpoints

**`GET /api/stores/[storeId]/products`** — List products for a store
- Auth: owner or assigned vendor
- Pagination: `?cursor=&limit=50`
- Search: `?search=` (name, SKU, brand)
- Already partially covered by `/api/stores/[storeId]/inventory` — can extend or keep separate

**`POST /api/stores/[storeId]/products`** — Create a product
- Auth: STORE_OWNER who owns the store
- Body:
  ```json
  {
    "name": "Cola Classic 12-pack",
    "sku": "BEV-001",
    "category": "Beverages",
    "brand": "BeverageCo",
    "unitCost": 4.99,
    "initialQuantity": 50,
    "lowStockThreshold": 10
  }
  ```
- Validation (Zod):
  - `name`: string, 1-200 chars
  - `sku`: string, 1-50 chars, alphanumeric + hyphens
  - `unitCost`: positive number
  - `initialQuantity`: non-negative integer (optional, default 0)
  - `lowStockThreshold`: non-negative integer (optional, default 10)
- Transaction: create Product + initial InventorySnapshot in `$transaction`
- SKU uniqueness: enforced by `@@unique([sku, storeId])`

**`PATCH /api/products/[productId]`** — Update a product
- Auth: `checkStoreAccess` on product's storeId
- Body: partial update of name, sku, category, brand, unitCost
- Validation: same rules, all optional
- Note: SKU change must re-validate uniqueness

**`DELETE /api/products/[productId]`** — Delete a product
- Auth: STORE_OWNER, `checkStoreAccess`
- Validation: block if product has pending/approved order line items
- Behavior: soft delete (add `deletedAt DateTime?` to Product model) or hard delete with cascade on snapshots
- Recommendation: soft delete — keeps order history intact

### Schema Changes

```prisma
model Product {
  // ... existing fields
  updatedAt DateTime @updatedAt           // NEW
  deletedAt DateTime?                     // NEW: soft delete

  @@index([storeId, deletedAt])           // NEW: filtered queries
}
```

### Validation Schema (`src/lib/validators/product.ts`)

```typescript
export const createProductSchema = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().min(1).max(50).regex(/^[A-Za-z0-9\-]+$/),
  category: z.string().max(100).optional(),
  brand: z.string().max(100).optional(),
  unitCost: z.number().positive(),
  initialQuantity: z.number().int().nonnegative().default(0),
  lowStockThreshold: z.number().int().nonnegative().default(10),
})
```

### Frontend Changes
- **New page: `/stores/[storeId]/products`** — Product management table
  - Add/edit/delete buttons
  - Inline or modal editing
  - Search and filter
- **Store detail page:** Add "Manage Products" link/button
- **Order creation wizard:** Already reads from `/api/stores/[storeId]/inventory` — no change needed if new products have snapshots

### How This Affects Inventory and Ordering
- Every new product must have an initial `InventorySnapshot` (quantity + threshold)
- Deleted (soft) products should be excluded from inventory views and order creation
- Existing orders referencing deleted products should still display correctly (historical data)

---

## C. Inventory Quantity Write Path

### The Problem
`InventorySnapshot` records are created only during POS mock connect and seeding. No API creates new snapshots. Quantities are frozen forever.

### Design Decision: Snapshots vs. Current-State

The existing `InventorySnapshot` model is already designed for time-series tracking. This is the right foundation. The recommended approach is:

1. **Keep `InventorySnapshot` as the append-only audit log** — never update, only insert new records
2. **Add a `currentQuantity` field to `Product`** — denormalized for fast reads, updated alongside snapshot inserts
3. **Every quantity change creates a new snapshot** with a `reason` field for audit trail

### Schema Changes

```prisma
model Product {
  // ... existing fields
  currentQuantity    Int     @default(0)    // NEW: denormalized current stock
  lowStockThreshold  Int     @default(10)   // NEW: move from snapshot to product
  updatedAt          DateTime @updatedAt
  deletedAt          DateTime?
}

model InventorySnapshot {
  id                String   @id @default(cuid())
  productId         String
  quantityBefore    Int                      // NEW: previous quantity
  quantityAfter     Int                      // NEW: resulting quantity
  quantityChange    Int                      // NEW: delta (+/-)
  reason            String                   // NEW: MANUAL_ADJUSTMENT, POS_SYNC, RECEIPT, SALE, INITIAL, COUNT
  notes             String?                  // NEW: optional context
  createdBy         String?                  // NEW: userId who made the change
  snapshotAt        DateTime @default(now())

  product Product @relation(fields: [productId], references: [id])

  @@index([productId, snapshotAt])           // NEW
}
```

### API Endpoints

**`POST /api/products/[productId]/adjustments`** — Record a stock adjustment
- Auth: `checkStoreAccess` on product's store
- Body:
  ```json
  {
    "quantity": 50,           // absolute new quantity (for counts)
    // OR
    "quantityChange": +25,    // relative delta (for receipts/adjustments)
    "reason": "RECEIPT",
    "notes": "Delivery from BeverageCo"
  }
  ```
- Validation: one of `quantity` or `quantityChange` required, not both
- Transaction (`$transaction`):
  1. Read current product quantity (with row lock: `FOR UPDATE` via raw query or optimistic locking)
  2. Calculate delta
  3. Create InventorySnapshot
  4. Update Product.currentQuantity
  5. If now below threshold → trigger low-stock notification
- Response: updated product with new quantity

**`GET /api/products/[productId]/history`** — View adjustment history
- Auth: `checkStoreAccess`
- Pagination: cursor-based
- Returns: snapshot list with reason, delta, user, timestamp

### Adjustment Reasons (Enum)
```
INITIAL        — First stock count when product is created
MANUAL_COUNT   — Physical inventory count (sets absolute value)
RECEIPT        — Stock received from vendor/shipment
SALE           — Stock sold (POS deduction)
RETURN         — Customer return
DAMAGE         — Damaged/expired stock written off
POS_SYNC       — Automated sync from POS system
ADJUSTMENT     — Generic manual adjustment
```

### Reconciliation Strategy
- POS sync writes snapshots with `reason: POS_SYNC`
- Manual counts write with `reason: MANUAL_COUNT` and set absolute quantity (overrides POS-derived values)
- The `quantityBefore`/`quantityAfter` fields provide a complete audit trail
- Dashboard can show "last reconciled" timestamp per store

### Migration Path
- Existing `InventorySnapshot` records: add `quantityBefore: 0`, `quantityAfter: {quantity}`, `quantityChange: {quantity}`, `reason: "INITIAL"`
- Move `lowStockThreshold` from snapshot to `Product` model
- Backfill `Product.currentQuantity` from latest snapshot's quantity
- Update all read paths to use `Product.currentQuantity` instead of joining to latest snapshot

### Impact on Existing Code
- `GET /api/inventory` — change from joining latest snapshot to reading `Product.currentQuantity`
- `GET /api/stores/[storeId]/inventory` — same change
- `PATCH /api/inventory/[productId]` — update Product.lowStockThreshold directly (simplifies from updating snapshot)
- `GET /api/dashboard/analytics` — update inventory health queries
- Low-stock cron — read from Product model directly (much simpler, eliminates N+1)

---

## D. Real POS Integration (Square)

### Current State
`POST /api/stores/[storeId]/connect` is a hardcoded mock: inserts 10 static products with `setTimeout(2000)`.

### Target Architecture

```
[Store Owner clicks "Connect Square"]
    ↓
[Redirect to Square OAuth authorize URL]
    ↓
[Square redirects back with authorization code]
    ↓
[Backend exchanges code for access_token + refresh_token]
    ↓
[Store tokens encrypted + stored in DB]
    ↓
[Initial sync job: pull catalog + inventory]
    ↓
[Webhook listener: receive real-time inventory changes]
    ↓
[Periodic reconciliation job: full sync every 6 hours]
```

### Schema Changes

```prisma
model Store {
  // ... existing fields
  posAccessToken    String?   // NEW: encrypted Square access token
  posRefreshToken   String?   // NEW: encrypted Square refresh token
  posTokenExpiresAt DateTime? // NEW: token expiry
  posMerchantId     String?   // NEW: Square merchant ID
  posLocationId     String?   // NEW: Square location ID
  lastSyncAt        DateTime? // NEW: last successful sync timestamp
}
```

### API Endpoints

**`GET /api/stores/[storeId]/pos/authorize`** — Initiate OAuth
- Generates Square OAuth URL with `state` param (CSRF + storeId)
- Redirects user to Square

**`GET /api/stores/[storeId]/pos/callback`** — OAuth callback
- Validates `state` param
- Exchanges `code` for `access_token` + `refresh_token`
- Encrypts and stores tokens
- Sets `posConnected: true`
- Enqueues initial sync job
- Redirects to store detail page

**`POST /api/stores/[storeId]/pos/sync`** — Manual sync trigger
- Auth: STORE_OWNER
- Fetches catalog + inventory from Square API
- Maps to local Product + InventorySnapshot records
- Idempotent: uses Square item IDs for matching

**`POST /api/webhooks/square`** — Square webhook receiver
- Validates Square webhook signature
- Handles events: `inventory.count.updated`, `catalog.version.updated`
- Creates InventorySnapshot records with `reason: POS_SYNC`

### Product Mapping and Idempotency

```prisma
model Product {
  // ... existing fields
  externalId   String?    // NEW: Square catalog item ID
  externalSync Boolean @default(false) // NEW: managed by POS vs manual

  @@unique([externalId, storeId])  // NEW: prevent duplicate imports
}
```

- First sync: create Product for each Square catalog item, using `externalId` for dedup
- Subsequent syncs: match by `externalId`, update name/price if changed, create snapshot for quantity changes
- Products created manually (no `externalId`) are not affected by POS sync

### Token Refresh Strategy
- Before any Square API call, check `posTokenExpiresAt`
- If within 5 minutes of expiry, refresh token first
- If refresh fails, mark `posConnected: false` and notify owner

### Failure Handling
- Webhook delivery failures: Square retries with exponential backoff
- Sync failures: log error, retry on next cron cycle, notify owner after 3 consecutive failures
- Token expiry: notify owner to re-authorize

### Implementation Order
1. OAuth flow (authorize + callback) — replaces mock connect
2. Initial catalog sync (pull products)
3. Initial inventory sync (pull quantities)
4. Webhook listener (real-time updates)
5. Periodic reconciliation cron (every 6 hours)
6. Token refresh logic

### Effort Estimate
This is the largest workstream. Recommend deferring to Tier 2 (weeks 3-5) and building manual product/inventory management first (Tier 1), so the system works without POS.

---

## E. Order Flow Hardening

### Current State
The order flow is the most complete part of the system. It needs hardening, not rebuilding.

### E1. Database Transaction on Order Creation
**File:** `src/app/api/orders/route.ts`

Wrap the product lookup + order creation in `prisma.$transaction`:

```typescript
const order = await prisma.$transaction(async (tx) => {
  const products = await tx.product.findMany({
    where: { id: { in: productIds }, storeId },
  })
  // ... calculate line totals
  return tx.order.create({
    data: { ... },
    include: { ... },
  })
})
```

This prevents race conditions where product prices change between lookup and insert.

### E2. Pagination on Order List
**File:** `src/app/api/orders/route.ts`

Add cursor-based pagination:

```typescript
// Query params: ?cursor=<lastOrderId>&limit=20&status=PENDING
const orders = await prisma.order.findMany({
  where,
  take: limit + 1,  // fetch one extra to determine hasMore
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  orderBy: { createdAt: "desc" },
  include: { ... },
})
const hasMore = orders.length > limit
if (hasMore) orders.pop()
return { orders, hasMore, nextCursor: orders[orders.length - 1]?.id }
```

Frontend: add "Load more" button or infinite scroll on orders page.

### E3. Order Cancellation
**New endpoint:** `PATCH /api/orders/[orderId]` with `status: "CANCELLED"`

- Only VENDOR who created the order can cancel
- Only PENDING orders can be cancelled
- Cancelled orders are soft-cancelled (status change, not delete)
- Add `CANCELLED` to allowed statuses

### E4. Idempotency
Add an `idempotencyKey` field to the order creation request:

```prisma
model Order {
  // ... existing fields
  idempotencyKey String?  @unique  // NEW
}
```

On `POST /api/orders`: if `idempotencyKey` is provided, check for existing order with that key. If found, return the existing order (200, not 201).

### E5. Pricing Consistency
Within the `$transaction`, lock product rows to prevent concurrent price changes:

```typescript
// Inside $transaction:
const products = await tx.$queryRaw`
  SELECT * FROM "Product" WHERE id = ANY(${productIds}) FOR SHARE
`
```

This ensures the prices used for calculation match the prices at commit time.

---

## F. Auth and Security Hardening

### F1. Login Rate Limiting
Replace in-memory Map with Upstash Redis:

```bash
npm install @upstash/ratelimit @upstash/redis
```

```typescript
// src/lib/rate-limit.ts
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const redis = new Redis({ url: process.env.UPSTASH_REDIS_URL, token: process.env.UPSTASH_REDIS_TOKEN })

export const loginLimiter = new Ratelimit({
  redis, limiter: Ratelimit.slidingWindow(5, "15 m"),
})

export const registerLimiter = new Ratelimit({
  redis, limiter: Ratelimit.slidingWindow(3, "15 m"),
})
```

Apply to NextAuth route and register route.

### F2. Password Reset
New endpoints:
- `POST /api/auth/forgot-password` — generates token, sends email (via Resend or similar)
- `POST /api/auth/reset-password` — validates token, updates password

Schema addition:
```prisma
model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  token     String   @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id])
}
```

### F3. Email Verification
Add `emailVerified DateTime?` to User model. On registration, send verification email. Gate certain actions behind verified email (e.g., creating stores, creating orders).

### F4. CSP Header
Add to `next.config.mjs` security headers:
```javascript
{ key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com;" }
```

### F5. Enum Enforcement
Prisma migration:
```prisma
enum UserRole { VENDOR STORE_OWNER }
enum OrderStatus { PENDING APPROVED REJECTED DELIVERED CANCELLED }
enum NotificationType { LOW_STOCK ORDER_SUBMITTED ORDER_APPROVED ORDER_REJECTED ORDER_DELIVERED POS_CONNECTED VENDOR_ASSIGNED VENDOR_REMOVED }
```

This change affects: schema, all API routes that set/check these values, all frontend constants, validators.

### F6. Middleware Fix
**File:** `src/middleware.ts` line 28

Change:
```typescript
if (pathname === "/inventory" || pathname === "/orders/new") {
```
To:
```typescript
if (pathname === "/orders/new") {
```

This unblocks STORE_OWNER from the inventory page, which the API already supports.

---

## G. Operational Readiness

### G1. Integration Tests
**Setup:** Vitest + test database (separate Supabase project or local Docker PostgreSQL)

Priority test targets:
1. Registration flow (create user + vendor + auto-signin)
2. Order creation (validation, auth, line items, notification)
3. Order status transitions (valid + invalid)
4. Inventory threshold update + notification trigger
5. Vendor-store assignment CRUD (once built)
6. Auth guard (reject unauthorized, reject wrong role)

### G2. Structured Logging
```bash
npm install pino pino-pretty
```

Create `src/lib/logger.ts`:
```typescript
import pino from "pino"
export const logger = pino({ level: process.env.LOG_LEVEL || "info" })
```

Add to all API routes: `logger.info({ action: "order_created", orderId, userId })`.

### G3. Error Tracking
```bash
npm install @sentry/nextjs
```

Initialize in `sentry.client.config.ts` and `sentry.server.config.ts`. Wrap API routes with Sentry error handler.

### G4. Cron Job Reliability
Refactor `checkAndCreateLowStockAlerts` to eliminate N+1:

```typescript
// Batch: get all low-stock products in one query
const lowStock = await prisma.product.findMany({
  where: { currentQuantity: { lte: prisma.raw('low_stock_threshold') } },
  include: { store: { select: { id: true, name: true, ownerId: true } } },
})

// Batch: get recent notifications for all relevant users
const recentNotifs = await prisma.notification.findMany({
  where: {
    type: "LOW_STOCK",
    createdAt: { gte: oneDayAgo },
    userId: { in: [...ownerIds, ...vendorUserIds] },
  },
})

// Group and create in batch
await prisma.notification.createMany({ data: [...notifications] })
```

### G5. Database Indexes
Add to migration:
```prisma
@@index([storeId, status])           // Order: filter by store + status
@@index([vendorId, createdAt])       // Order: vendor's order history
@@index([userId, read, createdAt])   // Notification: user's unread
@@index([productId, snapshotAt])     // InventorySnapshot: latest per product
@@index([storeId, deletedAt])        // Product: active products per store
```

### G6. Float to Decimal Migration
```prisma
// Change all financial fields:
unitCost  Decimal @db.Decimal(10, 2)
totalAmount Decimal @db.Decimal(10, 2)
lineTotal Decimal @db.Decimal(10, 2)
```

Migration steps:
1. Add new Decimal columns alongside Float columns
2. Backfill: `UPDATE "Product" SET "unitCostNew" = ROUND("unitCost"::numeric, 2)`
3. Drop old columns, rename new columns
4. Update all TypeScript to use Prisma Decimal type (returns string, needs `parseFloat` or Decimal.js)

---

# Phase 4: VERIFY

## Does the plan address critical blockers?

| Blocker | Plan Section | Status |
|---------|-------------|--------|
| No vendor-store assignment | Section A | ✅ Full CRUD + UI + notifications |
| No product management | Section B | ✅ Full CRUD + soft delete + validation |
| No inventory quantity updates | Section C | ✅ Adjustment API + audit trail + denormalized reads |
| POS is fake | Section D | ✅ Full OAuth + sync + webhook design |

## Does it preserve what works?

| Working Feature | Impact of Plan |
|----------------|---------------|
| Order creation flow | Enhanced with $transaction, not rewritten |
| Auth system | Extended with rate limiting + password reset, not replaced |
| Notification system | Same pattern extended to new events |
| Dashboard analytics | Read queries updated for denormalized quantity, no structural change |
| Inventory threshold editing | Simplified (reads from Product instead of snapshot join) |

## Does it distinguish MVP fixes from production hardening?

| Tier | Focus | Timeline |
|------|-------|----------|
| 1 | Functional completeness (assignment, products, inventory) | Weeks 1-2 |
| 2 | Real integrations + schema quality (POS, enums, Decimal) | Weeks 3-5 |
| 3 | Operational maturity (tests, logging, monitoring, security) | Weeks 6-8 |

---

# Phase 5: REPORT

## A. Current Backend Reality

**Real (end-to-end):** Auth, orders (full lifecycle), notifications, dashboard analytics, settings, inventory threshold editing
**Partial:** Store management (no edit UI, no delete), inventory browsing (middleware blocks owners), orders list (no pagination)
**Mocked:** POS integration (fake OAuth, hardcoded products, false "syncing" claim)
**Missing entirely:** Vendor-store assignment CRUD, product management CRUD, inventory quantity updates, password reset, email verification, integration tests, logging, monitoring

## B. Critical Backend Blockers

1. **No vendor-store assignment management** → multi-tenant model broken
2. **No product management** → catalog frozen at mock/seed data
3. **No inventory quantity updates** → core value proposition non-functional
4. **POS integration is fake** → primary data ingestion path is a lie

## C. Recommended Build Order

```
WEEK 1:  Vendor-store assignment CRUD + Product management CRUD
WEEK 2:  Inventory quantity write path + Middleware fix + Schema enums
WEEK 3:  Order hardening (transactions, pagination, cancellation)
WEEK 4:  Square OAuth + initial catalog sync
WEEK 5:  Square inventory sync + webhook listener + reconciliation
WEEK 6:  Auth hardening (Redis rate limiter, password reset)
WEEK 7:  Float→Decimal migration + database indexes + integration tests
WEEK 8:  Logging, monitoring, error tracking, CI/CD pipeline
```

## D. Backend Integration Blueprint

### D1. Vendor-Store Assignment
- **Objective:** Allow store owners to assign/remove vendors through the app
- **Endpoints:** `GET|POST /api/stores/[storeId]/vendors`, `DELETE /api/stores/[storeId]/vendors/[vendorId]`, `GET /api/vendors/search`
- **Schema:** Add `status` + `invitedBy` to `VendorStoreAssignment`; add index
- **Auth:** STORE_OWNER only for write operations; both roles for reads
- **Frontend:** Vendor management section on store detail page
- **Risks:** Need to handle removal of vendors with pending orders

### D2. Product Management
- **Objective:** Allow store owners to manage their product catalog
- **Endpoints:** `POST /api/stores/[storeId]/products`, `PATCH|DELETE /api/products/[productId]`
- **Schema:** Add `updatedAt`, `deletedAt`, `currentQuantity`, `lowStockThreshold`, `externalId` to Product
- **Auth:** STORE_OWNER for write; both roles for read
- **Frontend:** Product management page within store detail
- **Risks:** Soft delete must preserve order history references

### D3. Inventory Quantity Management
- **Objective:** Allow recording stock changes with full audit trail
- **Endpoints:** `POST /api/products/[productId]/adjustments`, `GET /api/products/[productId]/history`
- **Schema:** Redesign InventorySnapshot to audit-log pattern; denormalize currentQuantity to Product
- **Auth:** `checkStoreAccess` on product's store
- **Frontend:** Stock adjustment form on inventory page; history viewer
- **Risks:** Concurrent adjustments need locking or optimistic concurrency

### D4. Real POS Integration
- **Objective:** Replace mock with real Square OAuth + bidirectional sync
- **Endpoints:** `GET .../pos/authorize`, `GET .../pos/callback`, `POST .../pos/sync`, `POST /api/webhooks/square`
- **Schema:** Add token storage + sync fields to Store; add `externalId` to Product
- **Auth:** STORE_OWNER for connect; webhook validates Square signature
- **Frontend:** Replace `PosConnectWizard` setTimeout with real OAuth redirect
- **Risks:** Token refresh, webhook reliability, product mapping conflicts

## E. Migration Strategy

### Principle: Additive Changes First, Breaking Changes Last

1. **Week 1-2:** Add new tables/columns alongside existing ones. No existing API contracts change. New endpoints are additions, not replacements. Frontend changes are additive sections on existing pages.

2. **Week 3:** Order hardening changes are backward-compatible (pagination adds params, doesn't remove old behavior). Transaction wrapping is invisible to clients.

3. **Week 4-5:** POS integration replaces mock connect route. Old mock products remain in DB. New products get `externalId`. This is the first "replacing" change.

4. **Week 6-7:** Enum migration is the riskiest change. Strategy:
   - Add enum types to schema
   - Backfill existing string values to match enum values exactly
   - Change column types in single migration
   - Update all code references
   - Deploy in maintenance window

5. **Week 7:** Float→Decimal is also risky. Use the dual-column approach:
   - Add new Decimal columns
   - Backfill with ROUND()
   - Update code to read from new columns
   - Drop old columns
   - Deploy in maintenance window

### Rollback Strategy
- Each week's work is a separate Prisma migration
- If a migration fails, roll back to previous migration
- Feature flags for new UI sections (vendor management, product management)

## F. Engineering Task Breakdown

### Week 1 (8 tasks)
```
VSA-1: Create Prisma migration for VendorStoreAssignment status + index
VSA-2: Build GET /api/stores/[storeId]/vendors endpoint
VSA-3: Build POST /api/stores/[storeId]/vendors endpoint
VSA-4: Build DELETE /api/stores/[storeId]/vendors/[vendorId] endpoint
VSA-5: Build GET /api/vendors/search endpoint
VSA-6: Add vendor management UI to store detail page
PM-1:  Create Prisma migration for Product (updatedAt, deletedAt, currentQuantity, lowStockThreshold)
PM-2:  Build POST /api/stores/[storeId]/products endpoint + Zod validator
```

### Week 2 (8 tasks)
```
PM-3:  Build PATCH /api/products/[productId] endpoint
PM-4:  Build DELETE /api/products/[productId] (soft delete) endpoint
PM-5:  Build product management UI page
PM-6:  Backfill Product.currentQuantity + lowStockThreshold from existing snapshots
INV-1: Create Prisma migration for InventorySnapshot redesign
INV-2: Build POST /api/products/[productId]/adjustments endpoint
INV-3: Build GET /api/products/[productId]/history endpoint
INV-4: Update inventory read paths to use Product.currentQuantity
```

### Week 3 (6 tasks)
```
ORD-1: Wrap order creation in $transaction
ORD-2: Add cursor-based pagination to GET /api/orders
ORD-3: Add CANCELLED status + cancellation endpoint
ORD-4: Add idempotencyKey to Order model
ORD-5: Update orders page frontend for pagination
FIX-1: Remove STORE_OWNER block from middleware for /inventory
```

### Week 4-5 (8 tasks)
```
POS-1: Register Square developer app, get API credentials
POS-2: Build OAuth authorize + callback endpoints
POS-3: Build token storage with encryption
POS-4: Build initial catalog sync (Square → local products)
POS-5: Build initial inventory sync (Square → local snapshots)
POS-6: Build Square webhook receiver + signature validation
POS-7: Build token refresh logic
POS-8: Replace PosConnectWizard with real OAuth redirect
```

### Week 6-7 (8 tasks)
```
SEC-1: Install Upstash Redis + replace in-memory rate limiter
SEC-2: Add rate limiting to login + register endpoints
SEC-3: Build password reset flow (forgot + reset endpoints + email)
SEC-4: Add CSP header to next.config.mjs
SCH-1: Migrate String fields to Prisma enums
SCH-2: Migrate Float to Decimal for currency fields
SCH-3: Add composite database indexes
TST-1: Set up test database + Vitest API test harness
```

### Week 8 (6 tasks)
```
TST-2: Write integration tests for auth flows
TST-3: Write integration tests for order lifecycle
TST-4: Write integration tests for inventory + product CRUD
OPS-1: Add structured logging (Pino)
OPS-2: Add error tracking (Sentry)
OPS-3: Refactor low-stock cron to batch queries
```

**Total: ~44 tasks across 8 weeks**

## G. Risks and Tradeoffs

| Risk | Mitigation |
|------|-----------|
| InventorySnapshot redesign is a large migration | Use additive approach: add new columns, backfill, then drop old |
| Square OAuth adds external dependency | Build manual product/inventory management first (Tier 1) so system works without POS |
| Enum migration touches every file that reads/writes status | Use find-and-replace carefully; add type assertions in a single commit |
| Float→Decimal changes Prisma return types (string instead of number) | Create `toNumber()` utility; update all formatCurrency calls |
| Concurrent inventory adjustments | Use `$transaction` with `FOR UPDATE` row locking |
| Password reset requires email service | Use Resend (free tier: 100 emails/day) or defer to Tier 3 |
| Test database setup takes time | Start with in-memory SQLite for unit tests; Supabase test project for integration |

## H. Final Recommendation

### Build First (Weeks 1-2): The Three Missing CRUDs
Without vendor-store assignment, product management, and inventory quantity tracking, the app is a demo that cannot function with real users. These three workstreams share no external dependencies and can be built immediately with the existing tech stack. They transform the app from "works with seed data" to "works with real data."

### Build Second (Weeks 3-5): Hardening + Real POS
Order hardening is straightforward (transaction wrapping, pagination). The real POS integration is the largest single workstream but can be deferred because manual data entry (built in weeks 1-2) provides an alternative path. Start POS work only after the three CRUDs are tested and deployed.

### Do Not Rewrite Yet
- The auth system works. Extend it, don't replace it.
- The order flow works. Harden it, don't rebuild it.
- The notification pattern works. Add new event types to it, don't redesign it.
- The dashboard analytics work. Update queries for the new schema, don't restructure.

### Can Wait Until After Launch
- Email verification (nice to have, not blocking)
- CI/CD pipeline (deploy manually for now)
- WebSocket notifications (polling is fine for <100 concurrent users)
- Advanced analytics (current JS aggregation works for early data volumes)

---

*End of execution plan.*
