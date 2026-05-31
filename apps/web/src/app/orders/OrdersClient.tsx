'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Receipt, RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth, withFreshToken } from '@/lib/auth-store';
import { useCart } from '@/lib/cart-store';
import { ApiClientError } from '@/lib/api-client';
import { formatPrice, formatRelativeTime } from '@/lib/format';

const CLIENT_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  totalInPaise: number;
  createdAt: string;
  items: Array<{ id: string; productId: string; productName: string; quantity: number }>;
}

export function OrdersClient(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const addToCart = useCart((s) => s.add);
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'guest') router.replace('/login?next=/orders');
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await withFreshToken(async (token) => {
          const res = await fetch(`${CLIENT_BASE}/orders?pageSize=20`, {
            credentials: 'include',
            headers: { authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            const body = await res.json().catch(() => null) as { message?: string } | null;
            throw new ApiClientError(res.status, { statusCode: res.status, message: body?.message ?? 'Failed' });
          }
          return res.json() as Promise<{ data: OrderRow[] }>;
        });
        if (!cancelled) setOrders(data.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiClientError ? err.body.message : 'Could not load orders');
      }
    })();
    return () => { cancelled = true; };
  }, [status]);

  if (status !== 'authenticated') return <SkeletonState />;
  if (error) return (
    <p role="alert" className="mt-10 rounded-2xl border border-coral/30 bg-coral/10 px-5 py-4 text-sm text-coral">
      {error}
    </p>
  );
  if (!orders) return <SkeletonState />;

  if (orders.length === 0) {
    return (
      <div className="mt-12 grid place-items-center rounded-3xl border border-white/8 bg-ink-soft py-24 text-center">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">No orders yet</p>
          <h2 className="mt-3 font-display text-3xl text-cream">Your first plate is waiting.</h2>
          <p className="mt-2 text-sm text-cream/55">When you place an order it shows here with live status and a one-tap reorder.</p>
          <Link href="/menu" className="mt-6 inline-block">
            <Button>Browse the menu</Button>
          </Link>
        </div>
      </div>
    );
  }

  async function reorder(o: OrderRow): Promise<void> {
    // Fetch each product's full record (price + tax) before adding.
    for (const item of o.items) {
      try {
        const res = await fetch(`${CLIENT_BASE}/products/${item.productId}`);
        if (!res.ok) continue;
        const product = await res.json();
        addToCart(product, item.quantity);
      } catch {
        // Fail silently per item — partial reorder is better than none.
      }
    }
    router.push('/checkout');
  }

  return (
    <ul className="mt-10 space-y-4">
      {orders.map((o) => (
        <li key={o.id} className="flex flex-col gap-4 rounded-2xl border border-white/8 bg-ink-soft p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-lg text-cream">{o.orderNumber}</span>
              <span className="rounded-full border border-saffron/30 bg-saffron/10 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.2em] text-saffron">
                {o.status}
              </span>
              <span className="font-mono text-xs text-cream/45">{formatRelativeTime(o.createdAt)}</span>
            </p>
            <p className="mt-2 text-sm text-cream/65">
              {o.items.slice(0, 3).map((i) => `${i.quantity}× ${i.productName}`).join(' · ')}
              {o.items.length > 3 ? ` +${o.items.length - 3} more` : ''}
            </p>
            <p className="mt-2 font-mono text-sm tabular-nums text-cream/85">{formatPrice(o.totalInPaise)}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link href={`/orders/${o.id}`}>
              <Button variant="secondary" size="sm"><Receipt size={14} aria-hidden="true" /> Details</Button>
            </Link>
            <Button size="sm" onClick={() => void reorder(o)}>
              <RefreshCcw size={14} aria-hidden="true" /> Reorder
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SkeletonState(): JSX.Element {
  return (
    <div className="mt-10 space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="skeleton h-24 rounded-2xl" />
      ))}
    </div>
  );
}
