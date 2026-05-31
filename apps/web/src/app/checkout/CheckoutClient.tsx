'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { Check, CreditCard, Loader2, Smartphone, Tag, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/Input';
import { useAuth } from '@/lib/auth-store';
import { useCart, selectSubtotalPaise, selectTaxPaise, selectTotalPaise } from '@/lib/cart-store';
import { ordersApi } from '@/lib/orders-api';
import { ApiClientError } from '@/lib/api-client';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { RazorpayLoader, type RazorpayOptions } from '@/components/checkout/RazorpayLoader';

const guestSchema = z.object({
  name: z.string().min(2, 'Name is required').max(120),
  phone: z.string().regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone'),
});

interface BranchOption {
  id: string;
  name: string;
  slug: string;
  gstNumber: string | null;
}

type FulfilmentType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

interface CouponPreview {
  code: string;
  name: string;
  type: 'PERCENT' | 'FLAT' | 'FREE_DELIVERY' | 'BUY_X_GET_Y';
  discountValue: number;
  maxDiscountInPaise: number | null;
}

export function CheckoutClient({ branches }: { branches: BranchOption[] }): JSX.Element {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const lines = useCart((s) => s.lines);
  const subtotal = useCart(selectSubtotalPaise);
  const tax = useCart(selectTaxPaise);
  const total = useCart(selectTotalPaise);
  const clearCart = useCart((s) => s.clear);

  const [branchId, setBranchId] = useState<string>(branches[0]?.id ?? '');
  const [type, setType] = useState<FulfilmentType>('TAKEAWAY');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [tipInPaise, setTipInPaise] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);

  const idempotencyKey = useMemo(() => ordersApi.newIdempotencyKey(), []);

  // Pre-fill guest fields from the auth profile if signed in.
  useEffect(() => {
    if (user && !guestName) setGuestName(user.name);
    if (user?.phone && !guestPhone) setGuestPhone(user.phone);
  }, [user, guestName, guestPhone]);

  if (lines.length === 0) {
    return (
      <div className="mt-12 grid place-items-center rounded-3xl border border-white/8 bg-ink-soft py-24 text-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Empty cart</p>
          <h2 className="mt-3 font-display text-3xl text-cream">Your cart is empty.</h2>
          <p className="mt-2 text-sm text-cream/55">Add a few plates and come back.</p>
          <Link href="/menu" className="mt-6 inline-block">
            <Button>Browse the menu</Button>
          </Link>
        </div>
      </div>
    );
  }

  const computedDiscount = computeClientDiscount(coupon, subtotal);
  const expectedTotal = Math.max(0, subtotal + tax - computedDiscount + tipInPaise);

  async function applyCoupon(): Promise<void> {
    setCouponError(null);
    if (!couponCode.trim()) return;
    try {
      const preview = await ordersApi.previewCoupon(couponCode.trim().toUpperCase(), subtotal);
      setCoupon(preview);
    } catch (err) {
      setCoupon(null);
      setCouponError(err instanceof ApiClientError ? err.body.message : 'Coupon invalid');
    }
  }

  async function placeOrder(): Promise<void> {
    setTopError(null);

    if (!branchId) {
      setTopError('Pick a branch first');
      return;
    }
    if (!user) {
      const guest = guestSchema.safeParse({ name: guestName, phone: guestPhone });
      if (!guest.success) {
        setTopError(guest.error.issues[0]?.message ?? 'Enter your name and phone');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await ordersApi.place(
        {
          branchId,
          type,
          items: ordersApi.buildOrderItems(lines),
          guestName: user ? undefined : guestName,
          guestPhone: user ? undefined : guestPhone,
          couponCode: coupon?.code,
          tipInPaise,
          paymentMethod: 'UPI',
          preferredGateway: 'RAZORPAY',
          notes: notes || undefined,
        },
        idempotencyKey,
      );

      // Branch on the gateway returned by the API.
      if (result.payment.gateway === 'RAZORPAY' && result.payment.gatewayOrderId && result.payment.publicKey) {
        await openRazorpay({
          key: result.payment.publicKey,
          amount: result.payment.amountInPaise,
          currency: result.payment.currency,
          name: 'Satija',
          description: `Order ${result.order.orderNumber}`,
          order_id: result.payment.gatewayOrderId,
          prefill: {
            name: user?.name ?? guestName,
            email: user?.email ?? undefined,
            contact: user?.phone ?? guestPhone,
          },
          notes: { orderNumber: result.order.orderNumber },
          theme: { color: '#f59e0b' },
          handler: async (response) => {
            try {
              await ordersApi.captureRazorpay({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              clearCart();
              router.push(`/orders/${result.order.id}?placed=1`);
            } catch (err) {
              setTopError(err instanceof ApiClientError ? err.body.message : 'Could not confirm payment');
            }
          },
          modal: {
            ondismiss: () => setSubmitting(false),
            escape: true,
          },
        });
      } else if (result.payment.gateway === 'INTERNAL') {
        // No gateway configured (or CASH) — skip Checkout and show the order.
        clearCart();
        router.push(`/orders/${result.order.id}?placed=1&pending=1`);
      } else {
        setTopError('Stripe checkout is not yet enabled for this branch.');
        setSubmitting(false);
      }
    } catch (err) {
      setTopError(err instanceof ApiClientError ? err.body.message : 'Could not place order');
      setSubmitting(false);
    }
  }

  return (
    <>
      <RazorpayLoader />
      <div className="mt-12 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section className="space-y-7">
          <Card title="Branch">
            {branches.length === 0 ? (
              <p className="text-sm text-coral">No branches available right now.</p>
            ) : (
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-xl border border-ink-line bg-ink-soft px-4 py-3 text-cream focus:border-saffron focus:ring-2 focus:ring-saffron/30 focus:outline-none"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            )}
          </Card>

          <Card title="Fulfilment">
            <div className="grid grid-cols-3 gap-3">
              {(['DINE_IN', 'TAKEAWAY', 'DELIVERY'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={cn(
                    'rounded-xl border px-3 py-3 text-sm font-medium transition',
                    type === t
                      ? 'border-saffron bg-saffron text-ink'
                      : 'border-white/12 bg-ink-soft text-cream/70 hover:border-white/30 hover:text-cream',
                  )}
                  aria-pressed={type === t}
                >
                  {t === 'DINE_IN' ? 'Dine in' : t === 'TAKEAWAY' ? 'Takeaway' : 'Delivery'}
                </button>
              ))}
            </div>
          </Card>

          {!user ? (
            <Card title="Your details">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="guestName" required>Name</Label>
                  <Input id="guestName" value={guestName} onChange={(e) => setGuestName(e.target.value)} autoComplete="name" required />
                </div>
                <div>
                  <Label htmlFor="guestPhone" required>Phone</Label>
                  <Input id="guestPhone" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} type="tel" autoComplete="tel" placeholder="+91" required />
                </div>
              </div>
              <p className="mt-3 text-xs text-cream/45">
                Already have an account? <Link href={`/login?next=/checkout`} className="text-saffron hover:text-saffron-glow">Sign in</Link> to earn loyalty points on this order.
              </p>
            </Card>
          ) : null}

          <Card title="Coupon">
            <div className="flex gap-2">
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="WELCOME150"
                autoCapitalize="characters"
              />
              <Button type="button" variant="secondary" onClick={applyCoupon}>
                <Tag size={14} aria-hidden="true" /> Apply
              </Button>
            </div>
            {coupon ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-olive/30 bg-olive/10 px-3 py-1.5 text-xs text-olive">
                <Check size={12} aria-hidden="true" /> {coupon.code} applied · {couponLabel(coupon)}
              </p>
            ) : null}
            {couponError ? <p className="mt-3 text-xs text-coral">{couponError}</p> : null}
          </Card>

          <Card title="Tip">
            <div className="flex flex-wrap gap-2">
              {[0, 2_000, 5_000, 10_000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTipInPaise(v)}
                  className={cn(
                    'rounded-full border px-4 py-2 text-sm transition',
                    tipInPaise === v
                      ? 'border-saffron bg-saffron text-ink'
                      : 'border-white/12 text-cream/70 hover:text-cream',
                  )}
                >
                  {v === 0 ? 'No tip' : formatPrice(v)}
                </button>
              ))}
            </div>
          </Card>

          <Card title="Notes for the kitchen">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Allergies, dietary needs, plating preferences…" />
          </Card>

          <Card title="Payment">
            <div className="grid grid-cols-3 gap-3">
              <PaymentTile icon={<Smartphone size={18} aria-hidden="true" />} label="UPI" active />
              <PaymentTile icon={<CreditCard size={18} aria-hidden="true" />} label="Card" />
              <PaymentTile icon={<Wallet size={18} aria-hidden="true" />} label="Wallet" />
            </div>
            <p className="mt-3 text-xs text-cream/45">
              Razorpay handles the payment. We never see your card number.
            </p>
          </Card>
        </section>

        <aside className="self-start lg:sticky lg:top-28">
          <div className="rounded-3xl border border-white/8 bg-ink-soft p-7">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Summary</h2>
            <ul className="mt-5 space-y-3">
              {lines.map((l) => (
                <li key={l.productId} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="line-clamp-1 text-cream/85">
                    {l.quantity}× {l.name}
                  </span>
                  <span className="font-mono tabular-nums text-cream/70">
                    {formatPrice(l.unitPriceInPaise * l.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 space-y-2.5 border-t border-white/8 pt-5 text-sm">
              <Row label="Subtotal" value={formatPrice(subtotal)} />
              <Row label="GST" value={formatPrice(tax)} muted />
              {computedDiscount > 0 ? <Row label="Discount" value={`− ${formatPrice(computedDiscount)}`} tone="olive" /> : null}
              {tipInPaise > 0 ? <Row label="Tip" value={formatPrice(tipInPaise)} muted /> : null}
              <Row label="Total" value={formatPrice(expectedTotal)} bold />
            </div>

            {topError ? (
              <p role="alert" className="mt-5 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-xs text-coral">
                {topError}
              </p>
            ) : null}

            <Button
              type="button"
              size="lg"
              className="mt-6 w-full"
              onClick={placeOrder}
              disabled={submitting}
            >
              {submitting ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Processing…</> : `Pay ${formatPrice(expectedTotal)}`}
            </Button>

            <p className="mt-4 text-center text-[11px] text-cream/45">
              By paying you agree to our cancellation policy. Cancellations within 5 minutes are free.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

function Card({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="rounded-3xl border border-white/8 bg-ink-soft p-7">
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">{title}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Row({
  label, value, muted, bold, tone,
}: { label: string; value: string; muted?: boolean; bold?: boolean; tone?: 'olive' | 'coral' }): JSX.Element {
  return (
    <div className={cn(
      'flex items-baseline justify-between',
      muted && 'text-cream/55',
      tone === 'olive' && 'text-olive',
      tone === 'coral' && 'text-coral',
    )}>
      <span>{label}</span>
      <span className={cn('font-mono tabular-nums', bold && 'text-base font-semibold text-cream')}>
        {value}
      </span>
    </div>
  );
}

function PaymentTile({
  icon, label, active,
}: { icon: React.ReactNode; label: string; active?: boolean }): JSX.Element {
  return (
    <div className={cn(
      'flex flex-col items-center justify-center gap-2 rounded-xl border px-3 py-4 text-xs',
      active ? 'border-saffron bg-saffron/10 text-cream' : 'border-white/12 text-cream/55',
    )}>
      {icon}{label}
    </div>
  );
}

function couponLabel(c: CouponPreview): string {
  switch (c.type) {
    case 'PERCENT': {
      const cap = c.maxDiscountInPaise ? ` (up to ${formatPrice(c.maxDiscountInPaise)})` : '';
      return `${c.discountValue}% off${cap}`;
    }
    case 'FLAT':
      return `${formatPrice(Math.round(c.discountValue * 100))} off`;
    case 'FREE_DELIVERY':
      return 'Free delivery';
    case 'BUY_X_GET_Y':
      return 'Buy X get Y';
  }
}

function computeClientDiscount(coupon: CouponPreview | null, subtotal: number): number {
  // Display-only — the API recomputes the authoritative discount at place time.
  if (!coupon) return 0;
  switch (coupon.type) {
    case 'PERCENT': {
      const raw = Math.round((subtotal * coupon.discountValue) / 100);
      return coupon.maxDiscountInPaise ? Math.min(raw, coupon.maxDiscountInPaise) : raw;
    }
    case 'FLAT':
      return Math.min(subtotal, Math.round(coupon.discountValue * 100));
    case 'FREE_DELIVERY':
    case 'BUY_X_GET_Y':
      return 0;
  }
}

async function openRazorpay(options: RazorpayOptions): Promise<void> {
  // Wait for the script — at most ~3s, otherwise fail loud.
  const start = Date.now();
  while (typeof window.Razorpay !== 'function') {
    await new Promise((r) => setTimeout(r, 50));
    if (Date.now() - start > 3000) {
      throw new Error('Razorpay Checkout failed to load');
    }
  }
  new window.Razorpay(options).open();
}
