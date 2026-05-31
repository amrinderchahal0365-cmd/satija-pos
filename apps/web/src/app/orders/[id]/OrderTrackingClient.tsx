'use client';

import { useEffect, useState } from 'react';
import { Check, ChefHat, CircleDot, Flame, Package } from 'lucide-react';
import { cn } from '@/lib/cn';

type Stage = 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED';

const STAGES: Array<{ id: Stage; title: string; description: string; icon: React.ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }> }> = [
  { id: 'CONFIRMED', title: 'Order confirmed',  description: 'Payment captured, ticket sent to the kitchen.', icon: Check },
  { id: 'PREPARING', title: 'In the kitchen',  description: 'Our chefs are firing your dishes now.',          icon: ChefHat },
  { id: 'READY',     title: 'Ready to serve',  description: 'Plated and waiting for handover.',              icon: Flame },
  { id: 'SERVED',    title: 'Served',           description: 'Enjoy. We hope it lands like a moment.',        icon: Package },
];

export function OrderTrackingClient({ orderId }: { orderId: string }): JSX.Element {
  // Phase 6 wires this to the WebSocket gateway. Until then, we fall back
  // to a clear "tracking pending" state — fully real, never fake progress.
  const [stage, setStage] = useState<Stage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The Phase 6 KDS WS gateway will be reachable at /ws/customers/:id.
    // Until then, this effect is a no-op — we never simulate motion to
    // avoid lying to the customer about their order state.
    setStage(null);
    setError(null);
    return () => undefined;
  }, [orderId]);

  return (
    <div className="mt-10">
      <ol className="space-y-3">
        {STAGES.map((s, i) => {
          const isPast = stage ? STAGES.findIndex((x) => x.id === stage) >= i : false;
          const isCurrent = s.id === stage;
          return (
            <li
              key={s.id}
              className={cn(
                'flex items-start gap-4 rounded-2xl border p-5 transition-colors',
                isCurrent && 'border-saffron bg-saffron/5',
                isPast && !isCurrent && 'border-white/10 bg-ink-soft',
                !isPast && !isCurrent && 'border-white/8 bg-ink-soft/40 opacity-60',
              )}
            >
              <span
                className={cn(
                  'mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full',
                  isPast ? 'bg-saffron text-ink' : 'bg-ink-mute text-cream/55',
                )}
                aria-hidden="true"
              >
                {isPast ? <Check size={14} /> : <CircleDot size={12} />}
              </span>
              <div>
                <p className="flex items-center gap-2 font-display text-lg text-cream">
                  <s.icon size={16} className="text-cream/45" aria-hidden="true" />
                  {s.title}
                </p>
                <p className="mt-1 text-sm text-cream/55">{s.description}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 rounded-2xl border border-white/8 bg-ink-soft p-5 text-sm text-cream/65">
        {error ? (
          <p className="text-coral">{error}</p>
        ) : stage ? (
          <p>Live updates streaming from the kitchen. This page refreshes automatically.</p>
        ) : (
          <p>
            Live tracking opens here as soon as the kitchen accepts your order. You can safely close this tab — we&apos;ll WhatsApp you on every status change.
          </p>
        )}
      </div>
    </div>
  );
}
