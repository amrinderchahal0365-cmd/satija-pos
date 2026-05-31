'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth, withFreshToken } from '@/lib/auth';
import { usePrinter } from '@/lib/printer';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatPrice } from '@/lib/format';
import { buildReceiptBytes } from '@/lib/receipt';

type InvoiceData = Awaited<ReturnType<typeof api.invoice>>;

export default function PosOrderDetailPage(): JSX.Element {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const hydrate = useAuth((s) => s.hydrate);
  const printerStatus = usePrinter((s) => s.status);
  const printBytes = usePrinter((s) => s.print);

  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (status === 'guest') router.replace('/login');
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated' || !params?.id) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await withFreshToken((token) => api.invoice(token, params.id));
        if (!cancelled) setInvoice(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.body.message : 'Failed to load invoice');
      }
    })();
    return () => { cancelled = true; };
  }, [status, params]);

  async function reprint(): Promise<void> {
    if (!user || !invoice) return;
    if (printerStatus !== 'connected') { setError('Printer not connected.'); return; }
    try {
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
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-line bg-surface px-5 py-3">
        <Link href="/orders" className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft size={14} aria-hidden="true" /> Orders
        </Link>
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Invoice</p>
        <Button size="sm" variant="secondary" onClick={() => void reprint()} disabled={!invoice}>
          <Printer size={14} aria-hidden="true" /> Reprint
        </Button>
      </header>

      <main className="mx-auto max-w-2xl p-5">
        {error ? (
          <p role="alert" className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>
        ) : null}

        {!invoice ? (
          <div className="grid gap-3 mt-2">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-12 rounded-xl" />)}
          </div>
        ) : (
          <article className="overflow-hidden rounded-2xl border border-line bg-surface">
            <header className="border-b border-line p-6 text-center">
              <p className="font-display text-xl font-semibold uppercase tracking-wider">{invoice.branch.name}</p>
              <p className="mt-1 text-xs text-ink-muted">{invoice.branch.address}</p>
              {invoice.branch.gstNumber ? (
                <p className="mt-1 font-mono text-xs text-ink-muted">GSTIN: {invoice.branch.gstNumber}</p>
              ) : null}
            </header>

            <dl className="grid grid-cols-2 gap-y-2 border-b border-line px-6 py-4 text-sm">
              <dt className="text-ink-muted">Invoice</dt>
              <dd className="text-right font-mono tabular-nums">{invoice.invoiceNumber}</dd>
              <dt className="text-ink-muted">Order</dt>
              <dd className="text-right font-mono tabular-nums">{invoice.order.orderNumber}</dd>
              <dt className="text-ink-muted">Placed</dt>
              <dd className="text-right">{formatDateTime(invoice.order.placedAt)}</dd>
              <dt className="text-ink-muted">Type</dt>
              <dd className="text-right">{invoice.order.type}</dd>
              {invoice.customer.name ? (<><dt className="text-ink-muted">Guest</dt><dd className="text-right">{invoice.customer.name}</dd></>) : null}
              {invoice.customer.phone ? (<><dt className="text-ink-muted">Phone</dt><dd className="text-right">{invoice.customer.phone}</dd></>) : null}
            </dl>

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-[0.2em] text-ink-muted">
                  <th className="px-6 py-3 font-medium">Item</th>
                  <th className="px-6 py-3 font-medium text-right">Qty</th>
                  <th className="px-6 py-3 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoice.lines.map((l, i) => (
                  <tr key={i}>
                    <td className="px-6 py-3">{l.description}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{l.quantity}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{formatPrice(l.lineTotalInPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="space-y-2 border-t border-line px-6 py-4 text-sm">
              <Row label="Subtotal" value={formatPrice(invoice.subtotalInPaise)} />
              <Row label="CGST" value={formatPrice(invoice.cgstInPaise)} muted />
              <Row label="SGST" value={formatPrice(invoice.sgstInPaise)} muted />
              {invoice.discountInPaise > 0 ? <Row label="Discount" value={`- ${formatPrice(invoice.discountInPaise)}`} /> : null}
              {invoice.tipInPaise > 0 ? <Row label="Tip" value={formatPrice(invoice.tipInPaise)} /> : null}
              <Row label="Total" value={formatPrice(invoice.totalInPaise)} bold />
            </dl>

            {invoice.payment ? (
              <div className="border-t border-line px-6 py-4 text-sm text-ink-muted">
                Paid via {invoice.payment.method.toLowerCase()} · {invoice.payment.status}
              </div>
            ) : null}
          </article>
        )}
      </main>
    </div>
  );
}

function Row({
  label, value, muted, bold,
}: { label: string; value: string; muted?: boolean; bold?: boolean }): JSX.Element {
  return (
    <div className={`flex items-baseline justify-between ${muted ? 'text-ink-muted' : ''}`}>
      <dt>{label}</dt>
      <dd className={`font-mono tabular-nums ${bold ? 'text-base font-semibold text-ink' : ''}`}>{value}</dd>
    </div>
  );
}
