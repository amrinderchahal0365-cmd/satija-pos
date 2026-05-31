# Satija — Restaurant Platform

Production-grade restaurant ecosystem: customer web, admin, POS, KDS, AI, payments — built as a pnpm + Turborepo monorepo.

## Stack at a glance

- **Monorepo** pnpm + Turborepo
- **Frontends** Next.js 15 (App Router, React 19) — `web`, `pos`, `kds`, `admin`
- **3D layer** Three.js + GSAP + Lenis (cinematic skill stack)
- **API** NestJS 10 (Fastify) — REST + GraphQL + WebSocket
- **DB** PostgreSQL 16 + Prisma 5
- **Realtime** Socket.IO + Postgres NOTIFY/LISTEN
- **Cache / Queue** Redis 7 + BullMQ
- **Auth** JWT access + rotating refresh tokens, OAuth, RBAC
- **Payments** Razorpay (primary) + Stripe (fallback)
- **AI** OpenAI + statsforecast + pgvector
- **Notifications** Resend (email), MSG91 (SMS), Meta Cloud API (WhatsApp), FCM (push)

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system design and [ROADMAP.md](./ROADMAP.md) for the phased delivery plan.

## Prerequisites

- Node.js ≥ 20.10
- pnpm ≥ 9
- Docker + Docker Compose

## Quick start

```bash
# 1. Clone and install
pnpm install

# 2. Copy env template
cp .env.example .env

# 3. Start Postgres + Redis
docker compose up -d

# 4. Push the schema and seed the database
pnpm --filter @satija/db db:push
pnpm --filter @satija/db db:seed

# 5. Open Prisma Studio to inspect data
pnpm --filter @satija/db db:studio
```

Postgres runs at `localhost:5432`, Redis at `localhost:6379`. The Prisma schema is at `packages/db/prisma/schema.prisma`. The seed at `packages/db/prisma/seed.ts` inserts every menu item.

## Repository layout

```
restaurant/
├── apps/                    (Phase 2+)
│   ├── api/                  NestJS REST + GraphQL + WS
│   ├── web/                  Customer Next.js
│   ├── pos/                  POS Next.js
│   ├── kds/                  Kitchen Display Next.js
│   ├── admin/                Admin Next.js
│   └── worker/               BullMQ background jobs
├── packages/
│   ├── db/                   Prisma schema, client, migrations, seed   (Phase 1 ✅)
│   ├── ui/                   Shared shadcn/ui components               (Phase 3)
│   ├── auth/                 JWT, password, OAuth helpers              (Phase 2)
│   ├── types/                Shared TypeScript types & Zod schemas     (Phase 2)
│   ├── config/               Shared ESLint / TS / Prettier config      (Phase 2)
│   └── three-cinematic/      Three.js scene primitives                 (Phase 3)
├── infra/                   (Phase 12)
│   ├── terraform/
│   ├── github-actions/
│   └── docker/
├── docker-compose.yml       Local dev: Postgres + Redis                ✅
├── turbo.json               Turborepo pipeline                         ✅
├── pnpm-workspace.yaml                                                 ✅
├── package.json             Root workspace                             ✅
├── .env.example                                                        ✅
├── .gitignore                                                          ✅
├── ARCHITECTURE.md          Full system design                         ✅
├── ROADMAP.md               Phased delivery plan                       ✅
└── README.md                                                           ✅
```

## Phase status

| Phase | Component | Status |
|---|---|---|
| 1 | Foundation, schema, seed, dev env | ✅ shipped |
| 2 | NestJS API (auth, users, branches, catalog, audit, health) | ✅ shipped |
| 3 | Customer Next.js web (homepage, menu, product, auth, account, reservation, contact, offers, loyalty, reviews, order tracking) | ✅ shipped |
| 4 | Orders, Payments (Razorpay + Stripe), Webhooks, GST invoicing, Refunds, Checkout, Order history | ✅ shipped |
| 5 | POS app (touch-optimised, ESC/POS thermal printing, split payments, holds, cash drawer) | ✅ shipped |
| 6+ | See [ROADMAP.md](./ROADMAP.md) | |
