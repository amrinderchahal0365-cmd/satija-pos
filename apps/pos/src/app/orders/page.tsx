'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth, withFreshToken } from '@/lib/auth';
import { usePrinter } from '@/lib/printer';
import { api, ApiError } from '@/lib/api';
import { formatPrice, formatTime } from '@/lib/format';
import { buildReceiptBytes } from '@/lib/receipt';

interface Row {
  id: string;
  orderNumber: string;
  status: string;
  type: string;
  source: string;
  totalInPaise: number;
  createdAt: string;
  tableNumber: string | null;
  items: Array<{ id: string; productName: string; quantity: number; lineTotalInPaise: number }>;
}

export default function PosOrdersPage(): JSX.Element {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const hydrate = useAuth((s) => s.hydrate);
  const printerStatus = usePrinter((s) => s.status);
  const printBytes = usePrinter((s) => s.print);

  const [orders, setOrders] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reprinting, setReprinting] = useState<string | null>(null);

  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (status === 'guest') router.replace('/login');
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await withFreshToken((token) =>
          api.listOrders(token, { branchId: user?.branch?.id, pageSize: 50 }),
        );
        if (!cancelled) setOrders(res.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.body.message : 'Failed to load orders');
      }
    })();
    return () => { cancelled = true; };
  }, [status, user]);

  async function reprint(orderId: string): Promise<void> {
    if (!user) return;
    if (printerStatus !== 'connected') {
      setError('Printer is not connected.');
      return;
    }
    setReprinting(orderId);
    setError(null);
    try {
      const invoice = await withFreshToken((token) => api.invoice(token, orderId));
      const bytes = buildReceiptBytes({
        branch: invoice.branch,
        invoiceNumber: invoice.invoiceNumber,
        orderNumber: invoice.order.orderNumber,
        placedAt: invoice.order.placedAt,
        cashier: user.name,
        type: invoice.order.type,
        tableNumber: null,
        customer: invoice.customer,
        lines: invoice.lines.map((l) => ({
          description: l.description, quantity: l.quantity,
          unitPriceInPaise: l.unitPriceInPaise, lineTotalInPaise: l.lineTotalInPaise,
        })),
        subtotalInPaise: invoice.subtotalInPaise,
        cgstInPaise: invoice.cgstInPaise,
        sgstInPaise: invoice.sgstInPaise,
        totalInPaise: invoice.totalInPaise,
        discountInPaise: invoice.discountInPaise,
        tipInPaise: invoice.tipInPaise,
        payments: invoice.payment ? [{ method: invoice.payment.method, amountInPaise: invoice.totalInPaise }] : [],
        changeInPaise: 0,
      });
      await printBytes(bytes);
    } catch (err) {
      setError(err instanceof ApiError ? err.body.message : (err as Error).message);
    } finally {
      setReprinting(null);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-3">
        <Link href="/sale" className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft size={14} aria-hidden="true" /> Back to sale
        </Link>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Orders</p>
        <span className="text-xs text-ink-dim">{user?.branch?.name}</span>
      </header>

      <main className="mx-auto max-w-5xl p-5">
        <h1 className="text-2xl font-semibold tracking-tight">Today’s tickets</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Latest 50. Tap to reprint a receipt or refund (Phase 7 admin will add full audit views).
        </p>

        {error ? (
          <p role="alert" className="mt-4 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">
            {error}
          </p>
        ) : null}

        {!orders ? (
          <div className="mt-6 grid gap-3">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-12 grid place-items-center rounded-2xl border border-line bg-surface py-16 text-center text-ink-dim">
            <p>No orders yet today.</p>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-sm tabular-nums text-ink">{o.orderNumber}</span>
                    <StatusBadge status={o.status} />
                    <span className="font-mono text-xs text-ink-dim">{o.source} · {formatTime(o.createdAt)}</span>
                  </p>
                  <p className="mt-1 line-clamp-1 text-xs text-ink-muted">
                    {o.items.slice(0, 4).map((i) => `${i.quantity}× ${i.productName}`).join(' · ')}
                    {o.items.length > 4 ? ` +${o.items.length - 4}` : ''}
                  </p>
                  <p className="mt-1 font-mono text-sm tabular-nums">{formatPrice(o.totalInPaise)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void reprint(o.id)} disabled={reprinting === o.id}>
                    {reprinting === o.id ? 'Printing…' : <><Printer size={14} aria-hidden="true" /> Reprint</>}
                  </Button>
                  <Link href={`/orders/${o.id}`}>
                    <Button size="sm" variant="ghost"><Receipt size={14} aria-hidden="true" /> Details</Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: string }): JSX.Element {
  const map: Record<string, string> = {
    PENDING:    'border-warn/30 bg-warn/10 text-warn',
    CONFIRMED:  'border-info/30 bg-info/10 text-info',
    IN_PROGRESS:'border-info/30 bg-info/10 text-info',
    READY:      'border-ok/30 bg-ok/10 text-ok',
    COMPLETED:  'border-ok/30 bg-ok/10 text-ok',
    CANCELLED:  'border-bad/30 bg-bad/10 text-bad',
    REFUNDED:   'border-bad/30 bg-bad/10 text-bad',
  };
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] ${map[status] ?? 'border-line text-ink-muted'}`}>
      {status}
    </span>
  );
}
