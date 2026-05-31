'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Banknote, CreditCard, Loader2, Printer, Receipt, Smartphone, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useAuth, withFreshToken } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { priceCart } from '@/lib/pricing';
import { usePrinter } from '@/lib/printer';
import { api, ApiError } from '@/lib/api';
import { buildReceiptBytes } from '@/lib/receipt';

type TenderType = 'CASH' | 'UPI' | 'CARD';

interface Tender {
  id: string;
  type: TenderType;
  amountInPaise: number;
}

const PAYMENT_METHOD_FOR_API: Record<TenderType, 'CASH' | 'UPI' | 'CARD'> = {
  CASH: 'CASH',
  UPI: 'UPI',
  CARD: 'CARD',
};

export function CheckoutDrawer({ onClose }: { onClose: () => void }): JSX.Element {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const lines = useCart((s) => s.lines);
  const cartType = useCart((s) => s.type);
  const tableNumber = useCart((s) => s.tableNumber);
  const guestName = useCart((s) => s.guestName);
  const guestPhone = useCart((s) => s.guestPhone);
  const cartNotes = useCart((s) => s.notes);
  const clear = useCart((s) => s.clear);

  const printerStatus = usePrinter((s) => s.status);
  const printBytes = usePrinter((s) => s.print);
  const pulseDrawer = usePrinter((s) => s.pulseDrawer);

  const totals = useMemo(() => priceCart(lines), [lines]);

  const [tenders, setTenders] = useState<Tender[]>([]);
  const [activeType, setActiveType] = useState<TenderType>('CASH');
  const [amountText, setAmountText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);

  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  const totalTendered = tenders.reduce((s, t) => s + t.amountInPaise, 0);
  const remaining = Math.max(0, totals.totalInPaise - totalTendered);
  const change = Math.max(0, totalTendered - totals.totalInPaise);

  // Esc closes the sheet (unless we just completed an order — keep it open
  // for the print/drawer/done flow).
  useEffect(() => {
    if (completedOrderId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [completedOrderId, onClose]);

  function addTender(amountInPaise: number): void {
    if (amountInPaise <= 0) return;
    setTenders((cur) => [...cur, { id: crypto.randomUUID(), type: activeType, amountInPaise }]);
    setAmountText('');
  }

  function applyKeypad(token: string): void {
    if (token === 'C') { setAmountText(''); return; }
    if (token === '⌫') { setAmountText((s) => s.slice(0, -1)); return; }
    if (token === '00') { setAmountText((s) => (s + '00').replace(/^0+(?=\d)/, '')); return; }
    if (token === '.') { setAmountText((s) => (s.includes('.') ? s : (s || '0') + '.')); return; }
    setAmountText((s) => (s + token).replace(/^0+(?=\d)/, ''));
  }

  function applyShortcut(amountInPaise: number): void {
    setAmountText((amountInPaise / 100).toString());
  }

  const parsedAmountPaise = (() => {
    const num = Number(amountText);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100);
  })();

  function removeTender(id: string): void {
    setTenders((cur) => cur.filter((t) => t.id !== id));
  }

  async function placeAndPay(): Promise<void> {
    setError(null);
    if (totalTendered < totals.totalInPaise) {
      setError(`Tender ${formatPrice(remaining)} more before completing.`);
      return;
    }
    const branchId = user?.branch?.id;
    if (!branchId) {
      setError('No branch selected for this terminal.');
      return;
    }
    setSubmitting(true);
    try {
      // Pick a "primary" payment method for the API. Multi-tender splits
      // are reflected on the receipt and in audit/notes.
      const methods = Array.from(new Set(tenders.map((t) => t.type)));
      const primary: TenderType = (methods[0] ?? 'CASH') as TenderType;

      const splitsLine =
        tenders.length === 1 ? '' :
        tenders.map((t) => `${t.type} ${formatPrice(t.amountInPaise)}`).join(', ');

      const result = await withFreshToken((token) =>
        api.placeOrder(
          token,
          {
            branchId,
            type: cartType,
            source: 'POS',
            items: lines.map((l) => ({
              productId: l.productId, quantity: l.quantity, notes: l.notes,
            })),
            tableNumber: cartType === 'DINE_IN' ? tableNumber || undefined : undefined,
            guestName: !user || cartType !== 'DINE_IN' ? (guestName || undefined) : undefined,
            guestPhone: !user || cartType !== 'DINE_IN' ? (guestPhone || undefined) : undefined,
            notes: [cartNotes, splitsLine && `Splits: ${splitsLine}`].filter(Boolean).join('\n') || undefined,
            paymentMethod: PAYMENT_METHOD_FOR_API[primary],
            preferredGateway: 'RAZORPAY',
            tipInPaise: 0,
          },
          idempotencyKey,
        ),
      );

      // Build the printable receipt now that we have invoice numbers.
      const invoice = await withFreshToken((token) => api.invoice(token, result.order.id));

      const receiptInput = {
        branch: invoice.branch,
        invoiceNumber: invoice.invoiceNumber,
        orderNumber: invoice.order.orderNumber,
        placedAt: invoice.order.placedAt,
        cashier: user.name,
        type: invoice.order.type,
        tableNumber: tableNumber || null,
        customer: invoice.customer,
        lines: invoice.lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unitPriceInPaise: l.unitPriceInPaise,
          lineTotalInPaise: l.lineTotalInPaise,
        })),
        subtotalInPaise: invoice.subtotalInPaise,
        cgstInPaise: invoice.cgstInPaise,
        sgstInPaise: invoice.sgstInPaise,
        totalInPaise: invoice.totalInPaise,
        discountInPaise: invoice.discountInPaise,
        tipInPaise: invoice.tipInPaise,
        payments: tenders.map((t) => ({ method: t.type, amountInPaise: t.amountInPaise })),
        changeInPaise: change,
      };

      // Try to print + pulse drawer if connected. Failure is non-fatal —
      // the order is already placed in the API.
      if (printerStatus === 'connected') {
        try {
          const bytes = buildReceiptBytes(receiptInput, /* cashDrawer */ tenders.some((t) => t.type === 'CASH'));
          await printBytes(bytes);
        } catch (err) {
          console.warn('[pos] printer failed:', err);
        }
      } else if (tenders.some((t) => t.type === 'CASH')) {
        // No printer — skip drawer pulse silently.
      }

      setCompletedOrderId(result.order.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.body.message : 'Could not place order');
    } finally {
      setSubmitting(false);
    }
  }

  function done(): void {
    clear();
    setTenders([]);
    setCompletedOrderId(null);
    onClose();
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Checkout">
      <div className="absolute inset-0 bg-black/60" onClick={completedOrderId ? undefined : onClose} aria-hidden="true" />
      <aside className="relative ml-auto flex h-full w-full max-w-2xl flex-col border-l border-line bg-surface shadow-card">
        <header className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-brand">Charge</p>
            <p className="font-mono text-xl tabular-nums text-ink">{formatPrice(totals.totalInPaise)}</p>
          </div>
          <button
            type="button"
            onClick={completedOrderId ? done : onClose}
            aria-label="Close"
            className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-elev text-ink-muted hover:text-ink"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {completedOrderId ? (
          <CompletedView
            onPrint={async () => {
              if (printerStatus !== 'connected') {
                setError('Printer is not connected.');
                return;
              }
              const invoice = await withFreshToken((token) => api.invoice(token, completedOrderId));
              const bytes = buildReceiptBytes({
                branch: invoice.branch,
                invoiceNumber: invoice.invoiceNumber,
                orderNumber: invoice.order.orderNumber,
                placedAt: invoice.order.placedAt,
                cashier: user.name,
                type: invoice.order.type,
                tableNumber: tableNumber || null,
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
                payments: tenders.map((t) => ({ method: t.type, amountInPaise: t.amountInPaise })),
                changeInPaise: change,
              });
              try { await printBytes(bytes); } catch (err) { setError((err as Error).message); }
            }}
            onPulseDrawer={async () => { try { await pulseDrawer(); } catch (err) { setError((err as Error).message); } }}
            onDone={done}
            change={change}
          />
        ) : (
          <>
            <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-[1fr_18rem]">
              <div className="overflow-y-auto p-6">
                <h2 className="text-xs uppercase tracking-[0.2em] text-ink-muted">Tender</h2>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <TenderTile icon={<Banknote size={18} aria-hidden="true" />} label="Cash" active={activeType === 'CASH'} onClick={() => setActiveType('CASH')} />
                  <TenderTile icon={<Smartphone size={18} aria-hidden="true" />} label="UPI" active={activeType === 'UPI'} onClick={() => setActiveType('UPI')} />
                  <TenderTile icon={<CreditCard size={18} aria-hidden="true" />} label="Card" active={activeType === 'CARD'} onClick={() => setActiveType('CARD')} />
                </div>

                <div className="mt-6 rounded-2xl border border-line bg-canvas p-4">
                  <div className="flex items-baseline justify-between text-sm text-ink-muted">
                    <span>Amount</span>
                    <span className="font-mono">{remaining > 0 ? `Remaining ${formatPrice(remaining)}` : 'Fully tendered'}</span>
                  </div>
                  <Input
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ''))}
                    inputMode="decimal"
                    placeholder="0.00"
                    className="mt-2 text-keypad"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => applyShortcut(remaining)}>Exact ({formatPrice(remaining)})</Button>
                    {[10000, 20000, 50000, 100000].filter((v) => v >= remaining).slice(0, 3).map((v) => (
                      <Button key={v} size="sm" variant="secondary" onClick={() => applyShortcut(v)}>
                        {formatPrice(v)}
                      </Button>
                    ))}
                  </div>
                </div>

                <Keypad onKey={applyKeypad} />

                <Button
                  size="lg"
                  className="mt-4 w-full"
                  onClick={() => addTender(parsedAmountPaise)}
                  disabled={parsedAmountPaise <= 0}
                >
                  Add {activeType.toLowerCase()} tender
                </Button>
              </div>

              <aside className="flex flex-col border-t border-line bg-elev/40 md:border-l md:border-t-0">
                <div className="border-b border-line p-5">
                  <h3 className="text-xs uppercase tracking-[0.2em] text-ink-muted">Tenders</h3>
                  {tenders.length === 0 ? (
                    <p className="mt-3 text-sm text-ink-dim">Add a payment to begin.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {tenders.map((t) => (
                        <li key={t.id} className="flex items-center justify-between rounded-lg border border-line bg-canvas px-3 py-2">
                          <span className="text-sm">{t.type}</span>
                          <span className="font-mono tabular-nums text-sm">{formatPrice(t.amountInPaise)}</span>
                          <button
                            type="button"
                            onClick={() => removeTender(t.id)}
                            aria-label="Remove tender"
                            className="text-ink-dim hover:text-bad"
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2 p-5 text-sm">
                  <Row label="Tendered" value={formatPrice(totalTendered)} />
                  {change > 0 ? <Row label="Change" value={formatPrice(change)} tone="ok" /> : null}
                  <Row label="Total" value={formatPrice(totals.totalInPaise)} bold />
                </div>

                {error ? (
                  <p role="alert" className="mx-5 mb-4 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-xs text-bad">
                    {error}
                  </p>
                ) : null}

                <div className="mt-auto border-t border-line p-5">
                  <Button
                    variant="success"
                    size="lg"
                    className="w-full"
                    onClick={() => void placeAndPay()}
                    disabled={submitting || tenders.length === 0 || totalTendered < totals.totalInPaise}
                  >
                    {submitting
                      ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Placing…</>
                      : 'Complete & print'}
                  </Button>
                  <p className="mt-3 text-center text-[11px] text-ink-dim">
                    Server re-prices and re-validates GST before completing.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Keypad({ onKey }: { onKey: (k: string) => void }): JSX.Element {
  const KEYS = [
    '1','2','3',
    '4','5','6',
    '7','8','9',
    '00','0','.',
  ];
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          className="h-14 rounded-xl border border-line bg-canvas font-mono text-keypad text-ink hover:bg-elev active:scale-[0.99]"
        >
          {k}
        </button>
      ))}
      <button type="button" onClick={() => onKey('⌫')} className="h-14 rounded-xl border border-line bg-canvas font-mono text-base hover:bg-elev">⌫</button>
      <button type="button" onClick={() => onKey('C')}  className="h-14 rounded-xl border border-line bg-canvas font-mono text-base hover:bg-elev col-span-2">Clear</button>
    </div>
  );
}

function TenderTile({
  icon, label, active, onClick,
}: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs transition',
        active
          ? 'border-brand bg-brand/15 text-ink'
          : 'border-line bg-elev text-ink-muted hover:text-ink',
      )}
    >
      {icon}{label}
    </button>
  );
}

function CompletedView({
  onPrint, onPulseDrawer, onDone, change,
}: {
  onPrint: () => Promise<void>;
  onPulseDrawer: () => Promise<void>;
  onDone: () => void;
  change: number;
}): JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-10 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full bg-ok/15 text-ok">
        <Receipt size={28} aria-hidden="true" />
      </div>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Order placed.</h2>
        <p className="mt-2 text-sm text-ink-muted">Sent to the kitchen and the customer notification queue.</p>
        {change > 0 ? (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-ok/30 bg-ok/10 px-4 py-2 font-mono text-sm text-ok">
            Return change: {formatPrice(change)}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" onClick={() => void onPrint()}><Printer size={16} aria-hidden="true" /> Reprint receipt</Button>
        <Button variant="secondary" onClick={() => void onPulseDrawer()}>Open drawer</Button>
        <Button variant="success" onClick={onDone}>Next order</Button>
      </div>
    </div>
  );
}

function Row({
  label, value, bold, tone,
}: { label: string; value: string; bold?: boolean; tone?: 'ok' }): JSX.Element {
  return (
    <div className={cn('flex items-baseline justify-between', tone === 'ok' && 'text-ok')}>
      <span className="text-ink-muted">{label}</span>
      <span className={cn('font-mono tabular-nums', bold && 'text-base font-semibold text-ink')}>{value}</span>
    </div>
  );
}
