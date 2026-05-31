'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { ProductResponse } from '@satija/types';
import { cn } from '@/lib/cn';
import { formatPrice } from '@/lib/format';
import { useCart } from '@/lib/cart-store';

const SPICY_LABEL: Record<number, string> = {
  1: 'Mild',
  2: 'Spicy',
  3: 'Hot',
};

export function ProductCard({ product, eager = false }: { product: ProductResponse; eager?: boolean }): JSX.Element {
  const add = useCart((s) => s.add);

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-soft',
        'transition-all duration-300 hover:border-saffron/40 hover:shadow-card',
      )}
    >
      <Link href={`/menu/${product.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-ink-mute">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            priority={eager}
            sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center bg-saffron-glow">
            <span className="font-display text-5xl text-saffron-glow opacity-50">
              {product.name.slice(0, 2)}
            </span>
          </div>
        )}
        {product.isSpicy && product.spicyLevel > 0 ? (
          <span className="absolute left-3 top-3 rounded-full bg-coral px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-white">
            {SPICY_LABEL[product.spicyLevel] ?? 'Spicy'}
          </span>
        ) : null}
        {!product.isAvailable ? (
          <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-cream/70">
            Unavailable
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-saffron">
          {product.category.name}
        </p>
        <Link href={`/menu/${product.slug}`}>
          <h3 className="mt-2 font-display text-xl text-cream group-hover:text-saffron">
            {product.name}
          </h3>
        </Link>
        {product.shortDescription || product.description ? (
          <p className="mt-2 line-clamp-2 text-sm text-cream/55">
            {product.shortDescription ?? product.description}
          </p>
        ) : null}

        <div className="mt-auto flex items-end justify-between pt-5">
          <div>
            <p className="font-display text-2xl text-cream">{formatPrice(product.priceInPaise)}</p>
            {product.caloriesKcal ? (
              <p className="mt-0.5 font-mono text-[10px] tabular-nums text-cream/45">
                {product.caloriesKcal} kcal · {product.prepTimeMinutes} min
              </p>
            ) : (
              <p className="mt-0.5 font-mono text-[10px] tabular-nums text-cream/45">
                {product.prepTimeMinutes} min prep
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => add(product, 1)}
            disabled={!product.isAvailable}
            aria-label={`Add ${product.name} to cart`}
            className={cn(
              'inline-flex h-11 w-11 items-center justify-center rounded-full bg-saffron text-ink transition',
              'hover:bg-saffron-glow active:scale-95 disabled:opacity-40 disabled:pointer-events-none',
              'focus-visible:ring-2 focus-visible:ring-saffron-glow focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
            )}
          >
            <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
