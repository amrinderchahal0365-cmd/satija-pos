/**
 * Cart state — persisted to localStorage so a refresh doesn't lose items.
 * Pure store; UI components read with `useCart()`.
 *
 * Money is stored as integer paise. All math in this file is integer.
 */

'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProductResponse } from '@satija/types';

export interface CartLine {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  unitPriceInPaise: number;
  taxRate: number;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  isOpen: boolean;
  add: (product: ProductResponse, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      isOpen: false,

      add: (product, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.productId === product.id);
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.productId === product.id ? { ...l, quantity: l.quantity + quantity } : l,
              ),
              isOpen: true,
            };
          }
          return {
            lines: [
              ...state.lines,
              {
                productId: product.id,
                slug: product.slug,
                name: product.name,
                imageUrl: product.imageUrl,
                unitPriceInPaise: product.priceInPaise,
                taxRate: product.taxRate,
                quantity,
              },
            ],
            isOpen: true,
          };
        }),

      setQuantity: (productId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { lines: state.lines.filter((l) => l.productId !== productId) };
          }
          return {
            lines: state.lines.map((l) =>
              l.productId === productId ? { ...l, quantity: Math.min(99, quantity) } : l,
            ),
          };
        }),

      remove: (productId) =>
        set((state) => ({ lines: state.lines.filter((l) => l.productId !== productId) })),

      clear: () => set({ lines: [], isOpen: false }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      toggle: () => set((s) => ({ isOpen: !s.isOpen })),
    }),
    {
      name: 'satija-cart-v1',
      // Persist lines only; UI state (isOpen) should not survive page reloads.
      partialize: (state) => ({ lines: state.lines }),
    },
  ),
);

// ---------- Selectors ----------

export function selectItemCount(state: CartState): number {
  return state.lines.reduce((sum, l) => sum + l.quantity, 0);
}

export function selectSubtotalPaise(state: CartState): number {
  return state.lines.reduce((sum, l) => sum + l.unitPriceInPaise * l.quantity, 0);
}

export function selectTaxPaise(state: CartState): number {
  return state.lines.reduce((sum, l) => {
    const lineSubtotal = l.unitPriceInPaise * l.quantity;
    return sum + Math.round((lineSubtotal * l.taxRate) / 100);
  }, 0);
}

export function selectTotalPaise(state: CartState): number {
  return selectSubtotalPaise(state) + selectTaxPaise(state);
}
