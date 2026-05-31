# @satija/pos — Touch-optimised Point of Sale

Cashier-facing Next.js 15 app on **port 3001**. Reuses the Phase 4 API for
catalog, orders, payments, and invoicing. Adds:

- **WebUSB ESC/POS thermal printer** support (Epson, Star, Bixolon, Xprinter)
- **Split payments** (cash + UPI + card) with running balance
- **Hold / recall** tickets with persistence across power cycles
- **Cash-drawer pulse** via the same printer connection
- **Staff-only auth** — CUSTOMER role rejected at login

## Run

```bash
# from the monorepo root
pnpm --filter @satija/api dev      # API on :4000
pnpm --filter @satija/pos dev      # POS on :3001
```

The default seeded admin (`admin@satija.example`) lacks a password —
sign in by either:

1. Creating a manager via `POST /api/v1/auth/register` then promoting
   their role in the database, or
2. Running `pnpm --filter @satija/db db:studio` and editing the user.

## Pages

| Path | Purpose |
|---|---|
| `/`           | Landing — redirects to `/login` or `/sale` |
| `/login`      | Operator sign in (staff RBAC enforced) |
| `/sale`       | Order entry: product grid · cart · holds · checkout drawer |
| `/orders`     | Today’s tickets, reprint receipts |
| `/orders/[id]`| Invoice view |

## Printer setup

1. Plug the printer into the terminal via USB.
2. Click **Connect printer** in the header. Chrome shows the device picker.
3. Pick the printer; the chip turns green.
4. Receipts auto-print on every completed order. Cash drawer pulses
   when a cash tender is part of the split.

Vendors auto-detected: Epson (`0x04b8`), Star Micronics (`0x0519`),
Bixolon (`0x1504`), Xprinter (`0x0fe6`), POS-X (`0x0aa7`),
Custom Engineering (`0x0dd4`), SNBC (`0x154f`).

Browsers without WebUSB (Safari, Firefox) — receipts are still placed
through the API; printing falls back to the operator's system print
dialog. Use Chrome / Edge for full hardware support.

## Architecture notes

- **Money** is integer paise on every API call. UI conversions go
  through `lib/format.ts`.
- **Server is authoritative** — the POS shows a re-priced preview but
  the API recomputes subtotal, GST, and total at place-time using
  `OrderPricingService`.
- **Idempotency** — every checkout generates a fresh `Idempotency-Key`
  UUID, so accidental double-clicks never double-charge.
- **Holds** are persisted to `localStorage` so the terminal can power
  cycle without losing tickets that haven't been pushed yet.
- **No animations on operator surfaces** — all transitions are
  `transition-colors` only. Speed first.
