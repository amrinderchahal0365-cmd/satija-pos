'use client';

import { useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { ProductResponse } from '@satija/types';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/lib/cart-store';

export function ProductDetailActions({ product }: { product: ProductResponse }): JSX.Element {
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div
        className="inline-flex items-center rounded-full border border-white/12"
        role="group"
        aria-label="Quantity"
      >
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="grid h-12 w-12 place-items-center text-cream/70 hover:text-cream"
          aria-label="Decrease quantity"
        >
          <Minus size={14} aria-hidden="true" />
        </button>
        <span className="w-10 text-center font-mono text-base tabular-nums">{qty}</span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(99, q + 1))}
          className="grid h-12 w-12 place-items-center text-cream/70 hover:text-cream"
          aria-label="Increase quantity"
        >
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>

      <Button
        size="lg"
        onClick={() => add(product, qty)}
        disabled={!product.isAvailable}
        className="flex-1"
      >
        <ShoppingBag size={18} aria-hidden="true" />
        {product.isAvailable ? 'Add to cart' : 'Currently unavailable'}
      </Button>
    </div>
  );
}
