'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import {
  useCart,
  selectItemCount,
  selectSubtotalPaise,
  selectTaxPaise,
  selectTotalPaise,
  type CartLine,
} from '@/lib/cart-store';
import { Button } from '@/components/ui/Button';

export function CartDrawer(): JSX.Element {
  const isOpen = useCart((s) => s.isOpen);
  const close = useCart((s) => s.close);
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const itemCount = useCart(selectItemCount);
  const subtotal = useCart(selectSubtotalPaise);
  const tax = useCart(selectTaxPaise);
  const total = useCart(selectTotalPaise);

  // Lock body scroll while open. Esc to close.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, close]);

  return (
    <div
      className={cn('fixed inset-0 z-[60]', isOpen ? 'pointer-events-auto' : 'pointer-events-none')}
      aria-hidden={!isOpen}
    >
      <div
        className={cn(
          'absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300',
          isOpen ? 'opacity-100' : 'opacity-0',
        )}
        onClick={close}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Cart"
        className={cn(
          'absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/8 bg-ink-soft shadow-card',
          'transition-transform duration-300 ease-out',
          isOpen ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <header className="flex items-center justify-between border-b border-white/8 px-6 py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Cart</p>
            <h2 className="mt-1 font-display text-2xl text-cream">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close cart"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-cream/80 hover:bg-white/8"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {lines.length === 0 ? (
            <EmptyState close={close} />
          ) : (
            <ul className="divide-y divide-white/8">
              {lines.map((line) => (
                <CartLineRow
                  key={line.productId}
                  line={line}
                  onIncrement={() => setQty(line.productId, line.quantity + 1)}
                  onDecrement={() => setQty(line.productId, line.quantity - 1)}
                  onRemove={() => remove(line.productId)}
                />
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 ? (
          <footer className="space-y-4 border-t border-white/8 bg-ink/95 px-6 py-5">
            <Row label="Subtotal" value={formatPrice(subtotal)} />
            <Row label="GST (incl.)" value={formatPrice(tax)} muted />
            <Row label="Total" value={formatPrice(total)} bold />
            <Link href="/checkout" onClick={close} className="block">
              <Button size="lg" className="w-full">
                Continue to checkout
              </Button>
            </Link>
            <p className="text-center text-[11px] text-cream/45">
              Payment via Razorpay or Stripe — secured TLS, never stored on our servers.
            </p>
          </footer>
        ) : null}
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------

function CartLineRow({
  line,
  onIncrement,
  onDecrement,
  onRemove,
}: {
  line: CartLine;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
}): JSX.Element {
  const lineTotal = line.unitPriceInPaise * line.quantity;
  return (
    <li className="flex gap-4 py-4">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-mute">
        {line.imageUrl ? (
          <Image
            src={line.imageUrl}
            alt={line.name}
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center font-display text-xs text-cream/40">
            {line.name.slice(0, 2)}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col">
        <Link
          href={`/menu/${line.slug}`}
          className="text-sm font-medium text-cream hover:text-saffron"
        >
          {line.name}
        </Link>
        <p className="mt-1 text-xs text-cream/50">{formatPrice(line.unitPriceInPaise)} each</p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="inline-flex items-center rounded-full border border-white/12">
            <button
              type="button"
              onClick={onDecrement}
              aria-label={`Decrease quantity of ${line.name}`}
              className="grid h-8 w-8 place-items-center text-cream/70 hover:text-cream"
            >
              <Minus size={12} aria-hidden="true" />
            </button>
            <span className="w-7 text-center font-mono text-sm tabular-nums">{line.quantity}</span>
            <button
              type="button"
              onClick={onIncrement}
              aria-label={`Increase quantity of ${line.name}`}
              className="grid h-8 w-8 place-items-center text-cream/70 hover:text-cream"
            >
              <Plus size={12} aria-hidden="true" />
            </button>
          </div>
          <p className="font-mono text-sm tabular-nums">{formatPrice(lineTotal)}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${line.name}`}
        className="self-start text-cream/40 hover:text-coral"
      >
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </li>
  );
}

function EmptyState({ close }: { close: () => void }): JSX.Element {
  return (
    <div className="grid h-full place-items-center px-4 text-center">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-saffron">Empty</p>
        <h3 className="mt-3 font-display text-2xl text-cream">Nothing here yet.</h3>
        <p className="mt-2 text-sm text-cream/60">Browse the menu and add your first plate.</p>
        <Link href="/menu" onClick={close} className="mt-6 inline-block">
          <Button>Explore the menu</Button>
        </Link>
      </div>
    </div>
  );
}

function Row({
  label, value, muted, bold,
}: { label: string; value: string; muted?: boolean; bold?: boolean }): JSX.Element {
  return (
    <div className={cn('flex items-baseline justify-between text-sm', muted && 'text-cream/55')}>
      <span>{label}</span>
      <span className={cn('font-mono tabular-nums', bold && 'text-base font-semibold text-cream')}>{value}</span>
    </div>
  );
}
