# @satija/web — Customer storefront

Cinematic Next.js 15 (App Router, React 19) frontend that consumes the
Satija REST API. Pages are server-rendered for SEO and revalidated every
60 seconds; the hero scene is a Three.js + GSAP + Lenis flythrough
gated by `prefers-reduced-motion`.

## Run

From the monorepo root:

```bash
pnpm install
docker compose up -d                  # postgres + redis
pnpm --filter @satija/db db:push
pnpm --filter @satija/db db:seed

pnpm --filter @satija/api dev         # API on :4000
pnpm --filter @satija/web dev         # Web on :3000
```

The web app reads the API URL from `NEXT_PUBLIC_API_URL` (browser) and
`SATIJA_API_URL` (server-side). See `.env.example`.

## Pages shipped in Phase 3

| Path | Purpose |
|---|---|
| `/` | Cinematic hero, featured products, story, sweet bakery teaser, CTA |
| `/menu` | Server-rendered grid of all products with category filters and pagination |
| `/menu/[slug]` | Detail page with image, allergens, related products, add-to-cart |
| `/about` | Brand story, values |
| `/reservation` | Table booking form with Zod validation |
| `/contact` | Contact form + address + map iframe |
| `/reviews` | Curated 5-star reviews |
| `/offers` | Promo codes with one-tap copy |
| `/loyalty` | Tier table, how-it-works |
| `/login`, `/register` | Auth flows wired to `/api/v1/auth` |
| `/account` | Profile + loyalty + recent orders (auth-guarded) |
| `/orders/[id]` | Live order tracking (Phase 6 will add WS) |

## Architecture notes

- **Server Components** fetch the menu, categories, and product detail using
  `next/cache` revalidation tags so menu mutations on the API can revalidate
  precisely (`revalidateTag('products')`).
- **Auth tokens** — access in memory (Zustand), refresh in HttpOnly cookie
  set by the API. `AuthBoot` calls `/auth/refresh` once on mount so a hard
  refresh keeps the user signed in.
- **Cart** — Zustand + `persist` middleware, integer paise math, line totals
  computed server-side at checkout.
- **Three.js hero** — dynamic import with `ssr: false`. Reuses the workspace
  cinematic skill stack (PMREM IBL, scroll-tied camera, single rAF loop).
  Replaced by a poster image when `prefers-reduced-motion: reduce`.
- **Money** — every price is `Int` paise on the wire; `formatPrice` is the
  only place rendering goes through `Intl.NumberFormat`.
