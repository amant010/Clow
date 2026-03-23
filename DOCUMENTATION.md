# Clow - Complete Project Documentation

## Overview

**Clow** is a B2B SaaS platform built with Next.js 14 that enables CPG vendors to remotely monitor retail store inventory and submit replenishment orders. It connects **Store Owners** with **Vendors** through a shared dashboard for inventory tracking, order management, and automated low-stock alerts.

**Live URL:** https://shelflink.vercel.app

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14.2.35 (App Router) |
| Language | TypeScript 5 |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma 5.22.0 |
| Authentication | NextAuth 5.0.0-beta.30 (JWT + Credentials) |
| UI Components | shadcn/ui + Base UI + Lucide icons |
| Styling | Tailwind CSS 3.4.1 |
| Validation | Zod 4.3.6 |
| Testing | Vitest 4.1.0 + React Testing Library |
| Toast | Sonner 2.0.7 |
| Password Hashing | bcryptjs 3.0.3 |
| Deployment | Vercel |

---

## Database Schema

### User
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| email | String | Unique |
| passwordHash | String | bcrypt hashed |
| role | String | "VENDOR" or "STORE_OWNER" |
| name | String | |
| company | String? | Optional |
| createdAt | DateTime | Auto |
| updatedAt | DateTime | Auto |

### Store
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| name | String | |
| address | String? | Optional |
| ownerId | String | FK to User |
| posConnected | Boolean | Default: false |
| posType | String? | e.g., "square" |
| createdAt | DateTime | Auto |
| updatedAt | DateTime | Auto |

### Vendor
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| companyName | String | |
| userId | String | Unique, FK to User |
| createdAt | DateTime | Auto |

### VendorStoreAssignment
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| vendorId | String | FK to Vendor |
| storeId | String | FK to Store |
| assignedAt | DateTime | Auto |

Unique constraint: `[vendorId, storeId]`

### Product
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| name | String | |
| sku | String | |
| category | String? | Optional |
| brand | String? | Optional |
| unitCost | Float | |
| storeId | String | FK to Store |
| createdAt | DateTime | Auto |

Unique constraint: `[sku, storeId]`

### InventorySnapshot
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| productId | String | FK to Product |
| quantity | Int | |
| lowStockThreshold | Int | Default: 10 |
| snapshotAt | DateTime | Auto |

### Order
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| vendorId | String | FK to Vendor |
| storeId | String | FK to Store |
| status | String | PENDING / APPROVED / REJECTED / DELIVERED |
| totalAmount | Float | Default: 0 |
| notes | String? | Optional |
| createdAt | DateTime | Auto |
| updatedAt | DateTime | Auto |

### OrderLineItem
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| orderId | String | FK to Order (cascade delete) |
| productId | String | FK to Product |
| quantity | Int | |
| unitCost | Float | |
| lineTotal | Float | |

### Notification
| Column | Type | Notes |
|--------|------|-------|
| id | String (CUID) | Primary key |
| userId | String | FK to User |
| type | String | LOW_STOCK, ORDER_SUBMITTED, ORDER_APPROVED, ORDER_REJECTED, ORDER_DELIVERED, POS_CONNECTED |
| title | String | |
| message | String | |
| read | Boolean | Default: false |
| createdAt | DateTime | Auto |

---

## Application Routes

### Authentication Pages
| Route | Description |
|-------|-------------|
| `/` | Redirects to `/dashboard` (logged in) or `/login` |
| `/login` | Login page with email/password form |
| `/register` | Registration page with role selection |

### Dashboard Pages
| Route | Description | Access |
|-------|-------------|--------|
| `/dashboard` | Stats overview (role-specific content) | All authenticated |
| `/inventory` | Inventory management with filters | Vendor only |
| `/orders` | Orders list with status tabs | All authenticated |
| `/orders/new` | Create new replenishment order | Vendor only |
| `/orders/[orderId]` | Order detail with line items | Order creator or store owner |
| `/stores` | Store list (own/assigned stores) | All authenticated |
| `/stores/[storeId]` | Store detail with products | Owner or assigned vendor |
| `/stores/[storeId]/connect` | POS connection wizard | Store owner only |
| `/notifications` | Notification list with read/unread | All authenticated |
| `/settings` | Profile settings (name, company) | All authenticated |

---

## API Endpoints

### Authentication
| Method | Endpoint | Description | Rate Limit |
|--------|----------|-------------|------------|
| POST | `/api/auth/[...nextauth]` | NextAuth login/logout/session | None |
| POST | `/api/register` | User registration | 5 per 15 min per IP |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users/me` | Get current user profile |
| PATCH | `/api/users/me` | Update name, company |

### Stores
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stores` | List stores (own if owner, assigned if vendor) |
| POST | `/api/stores` | Create new store (store owner only) |
| GET | `/api/stores/[storeId]` | Store details with vendor assignments |
| PATCH | `/api/stores/[storeId]` | Update store name/address (owner only) |
| GET | `/api/stores/[storeId]/inventory` | Products in a store |
| POST | `/api/stores/[storeId]/connect` | Connect POS (creates 10 mock products) |

### Inventory
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/inventory` | List inventory with filtering (storeId, category, stockLevel, search) |
| PATCH | `/api/inventory/[productId]` | Update low stock threshold |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/orders` | List orders (filtered by role, status, storeId) |
| POST | `/api/orders` | Create order (vendor only, validates assignment) |
| GET | `/api/orders/[orderId]` | Order details with line items |
| PATCH | `/api/orders/[orderId]` | Update status/notes (validates transitions) |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | List notifications (unreadOnly, limit, offset) |
| PATCH | `/api/notifications/[notificationId]` | Mark as read |

### Cron
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cron/low-stock` | Check low stock, create alerts (requires CRON_SECRET) |

---

## Authentication & Authorization

### Auth System (`src/lib/auth.ts`)
- **Strategy:** JWT-based with NextAuth 5
- **Provider:** Credentials (email + bcrypt password)
- **Token data:** id, email, name, role, company
- **Config:** `trustHost: true` for Vercel deployment

### Middleware (`src/middleware.ts`)
- **Runtime:** Node.js (required for bcryptjs compatibility)
- **Public routes:** `/`, `/login`, `/register`
- **Redirects:** Logged-in users on auth pages go to `/dashboard`; unauthenticated users go to `/login`
- **Role-based:** `/inventory`, `/orders/new` = vendor only; `/stores/*/connect` = store owner only

### Auth Guards (`src/lib/auth-guard.ts`)
- `getAuthSession()` - Returns session or 401
- `requireRole(allowedRoles[])` - Validates role or 403
- `checkStoreAccess(userId, role, storeId)` - Verifies store access

### Password Requirements
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number

---

## Key Business Logic

### User Registration Flow
1. Validate input with Zod schema
2. Check email uniqueness
3. Hash password with bcryptjs (10 rounds)
4. Create User record
5. If role = VENDOR, create Vendor profile

### POS Connection Flow
1. Store owner initiates connection
2. System marks store as `posConnected=true`, `posType="square"`
3. Creates 10 mock products (5 beverages + 5 snacks) with inventory snapshots
4. Creates POS_CONNECTED notification

### Order Workflow
```
Vendor creates order (PENDING)
  -> Store Owner approves (APPROVED) or rejects (REJECTED)
    -> APPROVED orders can be marked DELIVERED
```

**Status transitions:**
- PENDING -> APPROVED or REJECTED
- APPROVED -> DELIVERED

Each transition creates a notification for the other party.

### Low Stock Alert System
- **Trigger:** Vercel cron job daily at 8 AM (`/api/cron/low-stock`)
- **Logic:** Find products where `quantity <= lowStockThreshold`
- **Notifications:** Sent to store owners and assigned vendors
- **Deduplication:** 24-hour window to prevent spam
- **Also triggers:** When a threshold is updated and product is below new threshold

### Dashboard Content

**Vendor Dashboard:**
- Assigned stores count
- Low stock items count
- Pending orders count
- Monthly order value
- Top 8 low-stock items widget

**Store Owner Dashboard:**
- Total stores count
- Pending orders count
- POS connection status
- Active vendor count
- Latest 5 pending orders widget

---

## Notification Types

| Type | Recipient | Trigger |
|------|-----------|---------|
| LOW_STOCK | Owner + Vendors | Cron job or threshold update |
| ORDER_SUBMITTED | Store Owner | Vendor creates order |
| ORDER_APPROVED | Vendor | Owner approves order |
| ORDER_REJECTED | Vendor | Owner rejects order |
| ORDER_DELIVERED | Store Owner | Order marked delivered |
| POS_CONNECTED | Store Owner | POS successfully connected |

---

## Data Validation Schemas

### Login (`src/lib/validators/auth.ts`)
```
email: valid email (required)
password: string (required)
```

### Register
```
name: string (min 2 chars)
email: valid email
password: string (min 8, uppercase + lowercase + number)
confirmPassword: must match password
role: "VENDOR" | "STORE_OWNER"
company: string (min 2 chars)
```

### Create Order (`src/lib/validators/order.ts`)
```
storeId: string (required)
notes: string (optional)
lineItems: array (min 1) of {
  productId: string
  quantity: positive integer
}
```

### Update Order
```
status: "APPROVED" | "REJECTED" | "DELIVERED" (optional)
notes: string (optional)
```

---

## Security

### Rate Limiting (`src/lib/rate-limit.ts`)
- In-memory sliding window rate limiter
- Auto-cleanup of stale entries every 5 minutes
- Registration: 5 requests per 15 min per IP

### Security Headers (`next.config.mjs`)
| Header | Value |
|--------|-------|
| X-Frame-Options | DENY |
| X-Content-Type-Options | nosniff |
| Referrer-Policy | strict-origin-when-cross-origin |
| X-DNS-Prefetch-Control | on |
| Strict-Transport-Security | max-age=31536000; includeSubDomains |
| Permissions-Policy | camera=(), microphone=(), geolocation=() |

---

## Testing

### Test Setup
- **Runner:** Vitest with jsdom environment
- **Config:** `vitest.config.ts` with React plugin and `@` path alias
- **Setup file:** `src/test/setup.ts` (imports jest-dom matchers)
- **Run:** `npm test` (watch mode) or `npm run test:run` (single run)

### Test Files

| File | Tests | Description |
|------|-------|-------------|
| `src/lib/validators/__tests__/auth.test.ts` | 8 | Login/register schema validation |
| `src/lib/validators/__tests__/order.test.ts` | 9 | Order creation/update validation |
| `src/lib/__tests__/utils.test.ts` | 8 | cn, formatCurrency, formatDate |
| `src/lib/__tests__/rate-limit.test.ts` | 5 | Rate limiter logic |
| `src/components/inventory/__tests__/stock-level-badge.test.tsx` | 4 | Badge rendering by stock level |
| `src/components/orders/__tests__/order-status-badge.test.tsx` | 5 | Status badge rendering |

**Total: 39 tests across 6 files**

---

## Project Structure

```
shelflink/
├── prisma/
│   ├── schema.prisma          # Database schema
│   └── seed.ts                # Demo data seeder
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout (SessionProvider, Toaster)
│   │   ├── page.tsx           # Root redirect
│   │   ├── error.tsx          # Root error boundary
│   │   ├── globals.css        # Global styles
│   │   ├── (auth)/
│   │   │   ├── layout.tsx     # Auth layout (centered card)
│   │   │   ├── error.tsx      # Auth error boundary
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx     # Dashboard layout (sidebar + header)
│   │   │   ├── error.tsx      # Dashboard error boundary
│   │   │   ├── dashboard/
│   │   │   │   ├── page.tsx
│   │   │   │   └── loading.tsx
│   │   │   ├── inventory/
│   │   │   │   ├── page.tsx
│   │   │   │   └── loading.tsx
│   │   │   ├── orders/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── loading.tsx
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [orderId]/page.tsx
│   │   │   ├── stores/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [storeId]/
│   │   │   │       ├── page.tsx
│   │   │   │       └── connect/page.tsx
│   │   │   ├── notifications/
│   │   │   │   ├── page.tsx
│   │   │   │   └── loading.tsx
│   │   │   └── settings/page.tsx
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── register/route.ts
│   │       ├── users/me/route.ts
│   │       ├── stores/
│   │       │   ├── route.ts
│   │       │   └── [storeId]/
│   │       │       ├── route.ts
│   │       │       ├── inventory/route.ts
│   │       │       └── connect/route.ts
│   │       ├── inventory/
│   │       │   ├── route.ts
│   │       │   └── [productId]/route.ts
│   │       ├── orders/
│   │       │   ├── route.ts
│   │       │   └── [orderId]/route.ts
│   │       ├── notifications/
│   │       │   ├── route.ts
│   │       │   └── [notificationId]/route.ts
│   │       └── cron/low-stock/route.ts
│   ├── components/
│   │   ├── auth/
│   │   │   ├── login-form.tsx
│   │   │   └── register-form.tsx
│   │   ├── dashboard/stats-card.tsx
│   │   ├── inventory/
│   │   │   ├── inventory-table.tsx
│   │   │   └── stock-level-badge.tsx
│   │   ├── layout/
│   │   │   ├── header.tsx
│   │   │   ├── sidebar.tsx
│   │   │   ├── mobile-nav.tsx
│   │   │   └── nav-items.tsx
│   │   ├── notifications/notification-bell.tsx
│   │   ├── orders/order-status-badge.tsx
│   │   ├── stores/
│   │   │   ├── store-list.tsx
│   │   │   ├── create-store-button.tsx
│   │   │   └── pos-connect-wizard.tsx
│   │   └── ui/ (shadcn components)
│   ├── lib/
│   │   ├── auth.ts             # NextAuth configuration
│   │   ├── auth-guard.ts       # Auth helper functions
│   │   ├── constants.ts        # Roles, statuses, nav items
│   │   ├── notifications.ts    # Notification creation logic
│   │   ├── prisma.ts           # Prisma client singleton
│   │   ├── rate-limit.ts       # In-memory rate limiter
│   │   ├── utils.ts            # cn, formatCurrency, formatDate
│   │   └── validators/
│   │       ├── auth.ts         # Login/register schemas
│   │       └── order.ts        # Order schemas
│   ├── test/setup.ts           # Vitest setup
│   └── types/next-auth.d.ts    # NextAuth type extensions
├── .env                        # Environment variables (not committed)
├── .env.example                # Environment template
├── .gitignore
├── next.config.mjs             # Next.js config + security headers
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── vercel.json                 # Cron job configuration
└── vitest.config.ts            # Test configuration
```

---

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| DATABASE_URL | Supabase pooler connection | `postgresql://postgres.PROJECT:PASSWORD@aws-1-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1` |
| DIRECT_URL | Supabase direct connection (migrations) | `postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres` |
| AUTH_SECRET | NextAuth JWT signing secret | Generate with `openssl rand -base64 32` |
| NEXTAUTH_URL | Application URL | `https://shelflink.vercel.app` |
| CRON_SECRET | Cron endpoint protection | Random hex string |

---

## Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `npm run dev` | `next dev` | Start dev server |
| `npm run build` | `prisma generate && next build` | Production build |
| `npm start` | `next start` | Start production server |
| `npm run lint` | `next lint` | Run ESLint |
| `npm test` | `vitest` | Run tests (watch mode) |
| `npm run test:run` | `vitest run` | Run tests (single run) |
| `npm run db:push` | `prisma db push` | Push schema to database |
| `npm run db:seed` | `ts-node ... prisma/seed.ts` | Seed demo data |

---

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Store Owner | sarah@freshmart.com | password123 |
| Store Owner | mike@cornerstore.com | password123 |
| Vendor | alex@beverageco.com | password123 |
| Vendor | jamie@snackworks.com | password123 |

---

## Deployment Notes

### Vercel Configuration
- **Cron:** Daily at 8 AM UTC (`0 8 * * *`) for low-stock checks
- **Runtime:** Node.js (middleware requires it for bcryptjs)
- **Build:** Auto-runs `prisma generate` via postinstall hook

### Supabase Connection
- Use **pooler URL** (port 6543) for `DATABASE_URL` with `?pgbouncer=true&connection_limit=1`
- Use **direct URL** (port 5432) for `DIRECT_URL` (migrations only)
- Vercel serverless functions cannot reach port 5432 directly

### Key Deployment Fixes Applied
1. Middleware set to `runtime = "nodejs"` (bcryptjs incompatible with Edge Runtime)
2. `trustHost: true` in NextAuth config for Vercel
3. Connection pooler URL required for Vercel -> Supabase connectivity
4. `?pgbouncer=true` parameter required for Prisma with Supavisor
5. AUTH_SECRET must match between `.env` and Vercel environment variables
