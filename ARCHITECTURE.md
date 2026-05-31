# Architecture

Production system design. Locked-in decisions across all delivery phases.

---

## 1. System topology

```
                          ┌─────────────────────────────────────────┐
                          │              Customer browser            │
                          └──────────────────┬──────────────────────┘
                                             │ HTTPS
              ┌──────────────────────────────┼───────────────────────────────┐
              │                              │                               │
        ┌─────▼──────┐                ┌──────▼──────┐                ┌──────▼──────┐
        │  web       │                │   pos       │                │   kds       │
        │  Next.js   │                │  Next.js    │                │  Next.js    │
        │  (Vercel)  │                │  (Vercel)   │                │  (Vercel)   │
        └─────┬──────┘                └──────┬──────┘                └──────┬──────┘
              │ REST + GraphQL               │ REST + WS                    │ WS only
              └──────────────────────────────┼───────────────────────────────┘
                                             │
                                       ┌─────▼───────┐
                                       │   API       │
                                       │   NestJS    │  ← REST /api/v1
                                       │   (Fly.io)  │  ← /graphql (Yoga)
                                       └─────┬───────┘  ← /ws/* (Socket.IO)
                       ┌─────────────────────┼─────────────────────┐
                       │                     │                     │
                  ┌────▼──────┐        ┌─────▼─────┐         ┌────▼─────┐
                  │ Postgres  │        │  Redis    │         │ Worker   │
                  │ (Neon)    │        │ (Upstash) │         │ BullMQ   │
                  └───────────┘        └───────────┘         │ (Fly)    │
                       ▲                     ▲              └────┬─────┘
                       │                     │                   │
                       │              external integrations: Razorpay,
                       │              Stripe, OpenAI, Resend, MSG91, WhatsApp,
                       │              FCM, S3 (R2)
                       │
                  pgvector for embeddings (customer segmentation, semantic search)
```

---

## 2. Tech stack — locked decisions

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript 5 strict everywhere | Single language across all apps and packages |
| Monorepo | pnpm workspaces + Turborepo | Fastest cold + warm builds; remote caching |
| Web framework (frontends) | Next.js 15 App Router (React 19, RSC) | Streaming, server actions, Vercel co-located |
| API framework | NestJS 10 with Fastify adapter | Modular DI, decorator routing, OpenAPI, GraphQL |
| Database | PostgreSQL 16 | Mature, JSONB, full-text search, pgvector |
| ORM | Prisma 5 | Type-safe, migrations, multi-DB support |
| Realtime | Socket.IO + Postgres LISTEN/NOTIFY adapter | Survives multi-instance horizontal scaling |
| Cache / Queue | Redis 7 + BullMQ | Battle-tested for restaurant volume |
| Auth | Custom: JWT (HS256, 15min) + rotating refresh tokens (opaque) + OAuth (Google/Facebook/Apple) | Full control, no vendor lock-in |
| Authorization | RBAC via `Role` × `Permission` tables, evaluated by NestJS guards | Granular, auditable |
| Payments | Razorpay (primary, INR/UPI/cards/netbanking/wallets/EMI) + Stripe (fallback for international) | Razorpay is the correct call for Indian GST market |
| Money representation | Integer paise (`Int` in Prisma, `number` in TS) | Float-safe, fintech-standard |
| GST | Per-product tax rate, computed server-side at order placement, stored on `OrderItem` | Audit-compliant invoicing |
| AI | OpenAI `gpt-4.1` (consultant Q&A) + statsforecast Python micro-service for time-series + pgvector embeddings | LLM where natural language is needed, classical ML where deterministic forecasts win |
| Email | Resend | Cleanest DX, deliverability |
| SMS | MSG91 | Best Indian carrier delivery rates |
| WhatsApp | Meta Cloud API | First-party, official |
| Push | Firebase Cloud Messaging | Cross-platform, free tier sufficient |
| Object storage | Cloudflare R2 | S3-compatible, no egress cost |
| Image pipeline | Next.js Image + R2 + on-the-fly resizing | Zero-config |
| Observability | Sentry (errors) + Axiom (logs) + Grafana Cloud (metrics) + Vercel Analytics (web vitals) | Best-in-class for each layer |
| CI/CD | GitHub Actions + Turborepo remote cache | Sub-2-min full pipeline |
| Infra-as-code | Terraform for cloud resources, Helm-style values for app config | Reproducible |

---

## 3. Module map (NestJS API)

| Module | Owns | Phase |
|---|---|---|
| `AuthModule` | Login, register, refresh, logout, OAuth callbacks, password reset | 2 |
| `UsersModule` | User CRUD, role assignment | 2 |
| `RolesModule` | RBAC | 2 |
| `BranchesModule` | Multi-branch support | 2 |
| `CategoriesModule` | Menu categories | 2 |
| `ProductsModule` | Menu products, combos, search | 2 |
| `OrdersModule` | Cart → order placement, status flow | 4 |
| `PaymentsModule` | Razorpay/Stripe orchestration, webhooks, refunds | 4 |
| `KitchenModule` | KDS state, WS gateway, prep timers | 6 |
| `InventoryModule` | Stock tracking, suppliers, purchase orders | 9 |
| `EmployeesModule` | HR, attendance, shifts | 7 |
| `CustomersModule` | Profiles, addresses | 4 |
| `LoyaltyModule` | Points, tiers, coupons, referrals | 10 |
| `ReservationModule` | Table booking, calendar | 8 |
| `NotificationModule` | Email/SMS/WhatsApp/Push dispatch via Bull queue | 8 |
| `ReviewsModule` | Product reviews + moderation | 7 |
| `AIModule` | Consultant Q&A, forecasting endpoints | 11 |
| `AnalyticsModule` | Aggregations, KPI endpoints | 7 |
| `AuditModule` | AuditLog write + query | 2 |
| `SettingsModule` | Per-branch + global config | 7 |
| `WebhooksModule` | Inbound from Razorpay, Stripe, WhatsApp delivery, etc. | 4 |

---

## 4. Data model overview

27 tables. Full schema lives at [`packages/db/prisma/schema.prisma`](./packages/db/prisma/schema.prisma).

### Identity
`User`, `Role`, `Permission`, `RefreshToken`, `OAuthAccount`

### Catalog
`Branch`, `Category`, `Product`, `ProductComboItem`

### Customers
`Customer`, `CustomerAddress`

### Orders & Payments
`Order`, `OrderItem`, `Payment`, `Refund`, `Coupon`

### Inventory & Procurement
`Inventory`, `InventoryLog`, `Supplier`, `Purchase`, `PurchaseItem`

### Workforce
`Employee`, `Attendance`, `Shift`, `EmployeeShift`

### Engagement
`Reservation`, `LoyaltyTransaction`, `Review`

### System
`Notification`, `AIReport`, `Setting`, `AuditLog`

### Money rule
Every monetary column is `Int` measured in **paise** (₹1 = 100 paise). Decimal math, taxes, percentage discounts are computed in JavaScript using integer arithmetic; rendering layers format to `₹` with `Intl.NumberFormat`.

---

## 5. Auth & RBAC flow

```
Client                    API                           DB
  │   POST /auth/login     │                             │
  │ ─────────────────────► │                             │
  │                        │  SELECT user WHERE email    │
  │                        │ ──────────────────────────► │
  │                        │  argon2.verify(password)    │
  │                        │  issue JWT (15min)          │
  │                        │  insert RefreshToken        │
  │                        │ ──────────────────────────► │
  │   { access, refresh }  │                             │
  │ ◄───────────────────── │                             │
  │                        │                             │
  │   GET /api/v1/orders   │                             │
  │   Authorization: Bearer│                             │
  │ ─────────────────────► │ JwtAuthGuard verifies sig   │
  │                        │ RolesGuard checks user.role │
  │                        │   has 'orders:read'         │
  │                        │  ✓ proceed                  │
  │                        │                             │
  │   401 (expired access) │                             │
  │ ◄───────────────────── │                             │
  │   POST /auth/refresh   │                             │
  │ ─────────────────────► │ verify refresh token, rotate│
  │                        │ revoke old, issue new pair  │
  │   { access, refresh }  │                             │
  │ ◄───────────────────── │                             │
```

Refresh tokens are **opaque random 256-bit strings**, stored hashed (SHA-256). One-time-use rotation: presenting a refresh token both validates it AND invalidates it; a fresh refresh token is issued in the response. Detection of token reuse triggers a full session revocation for that user.

OAuth callback creates a `User` if email is new, otherwise links the `OAuthAccount` to the existing user.

---

## 6. Order flow (Phase 4)

```
1. Cart built client-side (web, pos, qr-table)
2. POST /api/v1/orders
   - Server re-prices using current Product.priceInPaise (defends against tampering)
   - Computes tax per OrderItem using Product.taxRate
   - Validates Coupon (validity, minOrder, perCustomerLimit)
   - Reserves inventory (atomic decrement)
   - Inserts Order + OrderItems in a transaction
   - Returns Order + Payment intent (Razorpay order_id)
3. Client opens Razorpay checkout with order_id
4. On success, Razorpay POSTs webhook to /webhooks/razorpay
   - Signature verified
   - Payment row updated to CAPTURED
   - Order status → CONFIRMED
   - Order pushed onto Kitchen WS channel
   - Notification queued (WhatsApp + Email)
   - Loyalty points awarded
5. KDS receives WS event, displays order, kitchen flips status
6. Customer receives "ready" WhatsApp when status = READY
```

All order placement is **idempotent** by `Idempotency-Key` header.

---

## 7. Realtime (Socket.IO topology)

| Channel | Producers | Subscribers | Payload |
|---|---|---|---|
| `branch:{id}:orders` | API (on order create / status change) | KDS, POS, Admin | `{ orderId, status, kitchenStatus }` |
| `branch:{id}:inventory` | API (on stock change) | Admin | `{ inventoryId, currentStock }` |
| `customer:{id}:orders` | API (on customer's order status change) | Customer web | `{ orderId, status, eta }` |
| `branch:{id}:kds-timer` | Worker (every 5s) | KDS | `{ orderId, elapsedMs, isOverdue }` |

WS server uses the Postgres `LISTEN/NOTIFY` adapter so events fan out across multiple API instances without a separate message broker.

---

## 8. Caching & queue strategy

**Redis cache keys**:
- `menu:branch:{id}` — full denormalized menu, TTL 60s, busted on Product/Category mutation
- `kds:branch:{id}` — current KDS queue, TTL 30s, busted on OrderItem status change
- `analytics:dashboard:{id}:{date}` — pre-aggregated daily KPIs, TTL 5min

**BullMQ queues**:
- `notifications` — Email/SMS/WhatsApp/Push dispatch (priority by channel)
- `inventory-reorder` — runs daily at 02:00 IST, generates Purchase drafts when below reorder point
- `ai-forecasts` — runs nightly, generates demand/sales/inventory forecasts, writes `AIReport` rows
- `audit-flush` — buffers AuditLog writes for batched insert

---

## 9. AI architecture (Phase 11)

```
┌───────────────────────────┐
│  Admin asks consultant    │
│  "Why are sales down on   │
│   Tuesdays?"              │
└────────────┬──────────────┘
             │
             ▼
┌───────────────────────────┐
│  AIModule.consultant()    │
│  1. Pulls last 90 days of │
│     orders, items, traffic│
│     into a structured     │
│     summary               │
│  2. Asks gpt-4.1 with     │
│     summary + question    │
│  3. Stores AIReport row   │
└────────────┬──────────────┘
             │
             ▼
┌───────────────────────────┐
│  Forecast endpoints:      │
│  - /ai/forecast/sales     │  ──► Python sidecar (statsforecast)
│  - /ai/forecast/demand    │      ARIMA/Prophet/AutoETS
│  - /ai/forecast/inventory │      returns 28-day projection
└───────────────────────────┘

┌───────────────────────────┐
│  Customer segmentation    │
│  pgvector kNN on          │
│  embedding(order_history) │
│  computed nightly         │
└───────────────────────────┘
```

The AI layer never speaks directly to the database. It always goes through `AIModule` services that enforce row-level access control.

---

## 10. Multi-branch (multi-tenant within tenant)

Every operational table (`Order`, `Inventory`, `Reservation`, `Shift`) carries `branchId`. NestJS `BranchScopeInterceptor` reads `req.user.branchId` (for staff) or `?branchId=` (for super-admin) and adds it to every Prisma `where`. Cross-branch queries require `Permission: branches:read:all`.

---

## 11. Security checklist

- Argon2id password hashing (`m=65536, t=3, p=4`)
- JWT signing key rotation supported (`kid` claim)
- All secrets via env vars, never committed
- `helmet` middleware on all HTTP responses
- Rate limiting via Redis (per IP + per user)
- CSRF: API is stateless JWT, frontends use SameSite=Strict cookies for refresh token + CSRF token header
- Webhook endpoints verify provider signatures (Razorpay, Stripe, Meta)
- All money computations server-side; client prices are display-only
- `AuditLog` rows for every privileged action (refund, role change, price change)
- `dependabot.yml` + `pnpm audit` in CI
- Sentry error tracking with PII scrubbing

---

## 12. Performance targets

| Metric | Target |
|---|---|
| API p95 response time | ≤ 150ms |
| Web LCP (4G mobile) | ≤ 2.5s |
| KDS WS latency | ≤ 200ms |
| Order placement throughput (single branch) | ≥ 500 orders/min |
| Lighthouse performance (web) | ≥ 95 mobile |
| Lighthouse a11y (web) | ≥ 95 mobile |

These are enforced by CI (Lighthouse CI on web, k6 on API).
