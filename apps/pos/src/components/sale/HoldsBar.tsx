'use client';

import { Pause, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/lib/cart';
import { formatTime, formatPrice } from '@/lib/format';

export function HoldsBar(): JSX.Element | null {
  const heldOrders = useCart((s) => s.heldOrders);
  const recall = useCart((s) => s.recall);
  const drop = useCart((s) => s.drop);

  if (heldOrders.length === 0) return null;

  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
      <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-3 py-2 text-xs uppercase tracking-[0.2em] text-ink-muted">
        <Pause size={12} aria-hidden="true" /> {heldOrders.length} held
      </span>
      {heldOrders.map((h) => {
        const subtotal = h.lines.reduce((s, l) => s + l.unitPriceInPaise * l.quantity, 0);
        return (
          <div
            key={h.id}
            className="inline-flex shrink-0 items-stretch overflow-hidden rounded-full border border-line"
          >
            <Button
              size="sm" variant="ghost"
              onClick={() => recall(h.id)}
              className="rounded-r-none border-r border-line"
            >
              <span className="font-medium">{h.label}</span>
              <span className="ml-2 font-mono text-[11px] text-ink-dim">
                {h.lines.length} · {formatPrice(subtotal)} · {formatTime(h.heldAt)}
              </span>
            </Button>
            <button
              type="button"
              onClick={() => drop(h.id)}
              aria-label={`Drop ${h.label}`}
              className="grid w-9 place-items-center bg-elev text-ink-dim hover:bg-bad/15 hover:text-bad"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
