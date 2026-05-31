# @satija/api — REST + GraphQL + WebSocket gateway

NestJS 10 on Fastify. Production-grade auth, RBAC, catalog, and branch
management. OpenAPI docs auto-generated.

## Run

```bash
# from the monorepo root
pnpm install
docker compose up -d                 # postgres + redis
pnpm --filter @satija/db db:push     # create tables
pnpm --filter @satija/db db:seed     # seed roles + menu

pnpm --filter @satija/api dev        # http://localhost:4000
```

OpenAPI docs: http://localhost:4000/docs

## Endpoints (Phase 2)

| Verb | Path | Auth | Permission |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | public | — |
| `POST` | `/api/v1/auth/login` | public | — |
| `POST` | `/api/v1/auth/refresh` | refresh-cookie | — |
| `POST` | `/api/v1/auth/logout` | public | — |
| `POST` | `/api/v1/auth/logout-all` | bearer | — |
| `POST` | `/api/v1/auth/set-password` | bearer | — |
| `GET`  | `/api/v1/auth/me` | bearer | — |
| `GET`  | `/api/v1/users` | bearer | `customers:read` |
| `GET`  | `/api/v1/users/:id` | bearer | `customers:read` |
| `PATCH`| `/api/v1/users/:id` | bearer | `customers:write` |
| `DELETE`|`/api/v1/users/:id` | bearer | `customers:write` |
| `GET`  | `/api/v1/branches` | public | — |
| `GET`  | `/api/v1/branches/:id` | public | — |
| `POST` | `/api/v1/branches` | bearer | `settings:write` |
| `PATCH`| `/api/v1/branches/:id` | bearer | `settings:write` |
| `DELETE`|`/api/v1/branches/:id`| bearer | `settings:write` |
| `GET`  | `/api/v1/categories` | public | — |
| `GET`  | `/api/v1/categories/:id` | public | — |
| `POST` | `/api/v1/categories` | bearer | `catalog:write` |
| `PATCH`| `/api/v1/categories/:id` | bearer | `catalog:write` |
| `DELETE`|`/api/v1/categories/:id`| bearer | `catalog:delete` |
| `GET`  | `/api/v1/products` | public | — |
| `GET`  | `/api/v1/products/:id` | public | — |
| `GET`  | `/api/v1/products/by-slug/:slug` | public | — |
| `POST` | `/api/v1/products` | bearer | `catalog:write` |
| `PATCH`| `/api/v1/products/:id` | bearer | `catalog:write` |
| `DELETE`|`/api/v1/products/:id`| bearer | `catalog:delete` |
| `GET`  | `/health` | public | — |
| `GET`  | `/health/ready` | public | — |

## Quick smoke test

```bash
# 1. Register a customer
curl -s -X POST http://localhost:4000/api/v1/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"jane@example.com","password":"SecretPass1","name":"Jane Doe"}' | jq .

# 2. Login (returns access + refresh)
curl -s -X POST http://localhost:4000/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"jane@example.com","password":"SecretPass1"}' | jq .

# 3. Browse the public menu (no auth required)
curl -s "http://localhost:4000/api/v1/products?pageSize=5" | jq '.data[].name'

# 4. Get current user (use accessToken from step 2)
curl -s http://localhost:4000/api/v1/auth/me \
  -H 'authorization: Bearer <ACCESS_TOKEN>' | jq .
```

## Tests

```bash
pnpm --filter @satija/api test
```

## Build & Docker

```bash
pnpm --filter @satija/api build
docker build -f apps/api/Dockerfile -t satija/api .
```



## Phase 4 endpoints

| Verb | Path | Auth | Permission | Notes |
|---|---|---|---|---|
| `POST` | `/api/v1/orders` | optional bearer | — | Idempotent via `Idempotency-Key`. Re-prices server-side. |
| `GET`  | `/api/v1/orders` | bearer | — | Customers see their own; staff see their branch. |
| `GET`  | `/api/v1/orders/:id` | bearer | — | RBAC-scoped. |
| `GET`  | `/api/v1/orders/by-number/:n` | bearer | — | Lookup by `SAT-YYYYMMDD-000123`. |
| `GET`  | `/api/v1/orders/:id/invoice` | bearer | — | GST invoice with CGST/SGST split. |
| `POST` | `/api/v1/orders/:id/cancel` | bearer | — | Customers within 5 min; staff anytime. |
| `GET`  | `/api/v1/coupons/:code` | public | — | Live coupon preview for the cart. |
| `POST` | `/api/v1/payments/razorpay/capture` | public | — | Verifies Razorpay HMAC then flips order to CONFIRMED. |
| `POST` | `/api/v1/payments/:id/refund` | bearer | `orders:refund` | Full or partial. Audit-logged. |
| `POST` | `/webhooks/razorpay` | public (signed) | — | Authoritative status flip on `payment.captured` / `payment.failed`. |
| `POST` | `/webhooks/stripe` | public (signed) | — | `payment_intent.succeeded` / `.payment_failed`. |

### End-to-end smoke test (Razorpay test mode)

```bash
# 1. Seed and start
pnpm --filter @satija/db db:push && pnpm --filter @satija/db db:seed
pnpm --filter @satija/api dev

# 2. Place an order (anonymous)
curl -s -X POST http://localhost:4000/api/v1/orders \
  -H 'content-type: application/json' \
  -H 'idempotency-key: 11111111-1111-1111-1111-111111111111' \
  -d '{
    "branchId": "<paste from /branches>",
    "type": "TAKEAWAY",
    "items": [{ "productId": "<paste from /products>", "quantity": 2 }],
    "guestName": "Jane Doe",
    "guestPhone": "+919999999999",
    "preferredGateway": "RAZORPAY"
  }' | jq .

# 3. The web app's /checkout page wires the rest end-to-end.
```

When Razorpay env vars are absent, the API returns a payment with `gateway: "INTERNAL"` so cash/walk-in flows still work without a misleading error.
