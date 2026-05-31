'use client';

import { Minus, Pause, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useCart, type CartLine, type FulfilmentType } from '@/lib/cart';
import { priceCart } from '@/lib/pricing';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';

const TYPE_OPTIONS: Array<{ id: FulfilmentType; label: string }> = [
  { id: 'DINE_IN', label: 'Dine in' },
  { id: 'TAKEAWAY', label: 'Takeaway' },
  { id: 'DELIVERY', label: 'Delivery' },
];

export function CartPanel({ onCheckout }: { onCheckout: () => void }): JSX.Element {
  const lines = useCart((s) => s.lines);
  const type = useCart((s) => s.type);
  const tableNumber = useCart((s) => s.tableNumber);
  const guestName = useCart((s) => s.guestName);
  const guestPhone = useCart((s) => s.guestPhone);
  const setType = useCart((s) => s.setType);
  const setTable = useCart((s) => s.setTable);
  const setGuest = useCart((s) => s.setGuest);
  const setQuantity = useCart((s) => s.setQuantity);
  const removeLine = useCart((s) => s.removeLine);
  const hold = useCart((s) => s.hold);
  const clear = useCart((s) => s.clear);

  const totals = useMemo(() => priceCart(lines), [lines]);

  return (
    <aside className="flex h-full flex-col border-l border-line bg-surface">
      <header className="border-b border-line p-5">
        <div className="grid grid-cols-3 gap-2">
          {TYPE_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setType(o.id)}
              aria-pressed={type === o.id}
              className={cn(
                'rounded-lg border px-2 py-2.5 text-sm font-medium transition',
                type === o.id ? 'border-brand bg-brand text-canvas' : 'border-line bg-elev text-ink-muted hover:text-ink',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>

        {type === 'DINE_IN' ? (
          <Input
            className="mt-3"
            placeholder="Table number"
            value={tableNumber}
            inputMode="numeric"
            onChange={(e) => setTable(e.target.value)}
          />
        ) : (
          <div className="mt-3 grid gap-2">
            <Input placeholder="Guest name" value={guestName} onChange={(e) => setGuest(e.target.value, guestPhone)} autoComplete="off" />
            <Input placeholder="Phone" value={guestPhone} type="tel" inputMode="tel" onChange={(e) => setGuest(guestName, e.target.value)} autoComplete="off" />
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {lines.length === 0 ? (
          <div className="grid h-full place-items-center text-center text-ink-dim">
            <p>Tap a product to start a ticket.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {lines.map((l) => (
              <CartLineRow
                key={l.productId}
                line={l}
                onIncrement={() => setQuantity(l.productId, l.quantity + 1)}
                onDecrement={() => setQuantity(l.productId, l.quantity - 1)}
                onRemove={() => removeLine(l.productId)}
              />
            ))}
          </ul>
        )}
      </div>

      <footer className="space-y-3 border-t border-line bg-elev/50 p-5">
        <Row label="Subtotal" value={formatPrice(totals.subtotalInPaise)} />
        <Row label="GST" value={formatPrice(totals.taxInPaise)} muted />
        <Row label="Total" value={formatPrice(totals.totalInPaise)} bold />

        <div className="grid grid-cols-3 gap-2 pt-2">
          <Button variant="secondary" size="md" onClick={hold} disabled={lines.length === 0}>
            <Pause size={14} aria-hidden="true" /> Hold
          </Button>
          <Button variant="secondary" size="md" onClick={clear} disabled={lines.length === 0}>
            <Trash2 size={14} aria-hidden="true" /> Clear
          </Button>
          <Button size="md" onClick={onCheckout} disabled={lines.length === 0}>
            Charge
          </Button>
        </div>
      </footer>
    </aside>
  );
}

function CartLineRow({
  line, onIncrement, onDecrement, onRemove,
}: {
  line: CartLine;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}): JSX.Element {
  const lineTotal = line.unitPriceInPaise * line.quantity;
  return (
    <li className="rounded-xl border border-line bg-canvas p-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="line-clamp-2 text-sm font-medium">{line.name}</span>
        <span className="font-mono tabular-nums text-sm">{formatPrice(lineTotal)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <p className="font-mono text-[11px] tabular-nums text-ink-dim">
          {formatPrice(line.unitPriceInPaise)} ea
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDecrement}
            aria-label={`Decrease ${line.name}`}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-elev text-ink-muted hover:text-ink"
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <span className="w-7 text-center font-mono text-sm tabular-nums">{line.quantity}</span>
          <button
            type="button"
            onClick={onIncrement}
            aria-label={`Increase ${line.name}`}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-elev text-ink-muted hover:text-ink"
          >
            <Plus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${line.name}`}
            className="ml-1 grid h-9 w-9 place-items-center rounded-lg text-ink-dim hover:bg-bad/15 hover:text-bad"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}

function Row({
  label, value, muted, bold,
}: { label: string; value: string; muted?: boolean; bold?: boolean }): JSX.Element {
  return (
    <div className={cn('flex items-baseline justify-between text-sm', muted && 'text-ink-muted')}>
      <span>{label}</span>
      <span className={cn('font-mono tabular-nums', bold && 'text-base font-semibold text-ink')}>{value}</span>
    </div>
  );
}
