# Roadmap

Phased delivery plan. Each phase ships fully working, type-safe, tested code with no stubs and no TODO comments.

| # | Title | Files in chat | Output |
|---|---|---|---|
| **1** | **Foundation** ✅ | 15 files | Monorepo, Prisma schema (27 tables), full menu seed, Docker dev env |
| 2 | NestJS API core | ~40 files | Auth (JWT+refresh+OAuth+RBAC), Users, Roles, Branches, Products, Categories. Full e2e tests with Vitest. OpenAPI spec. |
| 3 | Customer web | ~30 files | Next.js 15 app: Homepage, Menu, Product, About, Reviews, Contact, Reservation, Offers, Loyalty pages. Cinematic Three.js layer. shadcn/ui. |
| 4 | Orders + Payments | ~25 files | Cart, OrdersModule, PaymentsModule, Razorpay + Stripe integration, GST invoicing, idempotency, refund flow. Webhook handling with signature verification. |
| 5 | POS app | ~25 files | Touch-optimised Next.js POS: order entry, split payments, hold/save, receipt print (ESC/POS), barcode scanner, GST receipts. |
| 6 | KDS | ~12 files | Kitchen Display: live WS-driven order queue, prep timers, status flow Pending → Preparing → Ready → Delivered. |
| 7 | Admin dashboards | ~35 files | Analytics (charts via Tremor), CRM, Inventory, Marketing, Employees, Reviews moderation. |
| 8 | Reservations + Notifications | ~20 files | Table booking calendar with availability engine. NotificationModule dispatching Email (Resend), SMS (MSG91), WhatsApp (Meta Cloud), Push (FCM) via BullMQ. |
| 9 | Inventory + Procurement | ~20 files | Stock deduction on order, supplier CRUD, PurchaseOrder lifecycle, waste log, smart reorder worker (BullMQ cron). |
| 10 | Loyalty + Coupons | ~15 files | Points engine, tier transitions, coupon validation, referral tracking. |
| 11 | AI | ~25 files | OpenAI consultant Q&A, Python statsforecast sidecar (sales/demand/inventory forecasting), pgvector customer segmentation. |
| 12 | DevOps | ~30 files | GitHub Actions CI (lint, test, Lighthouse, k6), Turborepo remote cache, Sentry/Axiom/Grafana wiring, Terraform for Neon + Upstash + Fly + Vercel + R2, deploy guide. |

**Total:** ~290 files of production code. Built across the next 11 turns.

## Quality bar (every phase)

- TypeScript strict, no `any` outside justified `unknown`-narrowing
- 100% of API endpoints validated with Zod / class-validator
- Vitest unit tests for service logic
- Playwright e2e tests for critical user flows
- Lighthouse score ≥ 95 (perf, a11y, best-practices) on every public page
- WCAG 2.2 AA throughout
- All database queries through Prisma — no raw SQL except for read replicas / aggregations
- All money in integer paise
- All async work goes through BullMQ — no in-process setTimeout for business logic
- All external integrations have signature/webhook verification
- All privileged actions write `AuditLog` rows

## What I cannot deliver from inside this conversation

These require accounts and credentials only the user can provision. The code will be wired correctly with `.env.example` documenting each variable; the user supplies values at deploy time:

- **Razorpay** merchant account, KYC, webhook URL config
- **Stripe** account, API keys
- **Meta WhatsApp Business** approval and phone number registration
- **OpenAI** API key
- **Resend / MSG91 / FCM** API keys
- **Cloudflare R2** bucket and access keys
- **Neon / Upstash / Fly / Vercel** project provisioning (the Terraform module produces the project; running it requires the user's cloud credentials)

Every integration is built so it works end-to-end the moment the user pastes valid credentials into `.env`. No code changes required to go live.
