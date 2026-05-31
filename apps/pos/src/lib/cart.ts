/**
 * POS cart store. Held in memory; the POS clears between orders. Every
 * line stores tax rate and notes so receipts and orders carry exact
 * snapshots even if the kitchen edits the catalog mid-shift.
 *
 * Held orders persist locally so power-cycling the terminal does not
 * lose tickets that haven't been pushed to the API yet.
 */

'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProductResponse } from '@satija/types';

export type FulfilmentType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';

export interface CartLine {
  productId: string;
  name: string;
  unitPriceInPaise: number;
  taxRate: number;
  isTaxInclusive: boolean;
  quantity: number;
  notes?: string;
}

export interface HeldOrder {
  id: string;
  label: string;
  type: FulfilmentType;
  tableNumber?: string;
  guestName?: string;
  guestPhone?: string;
  notes?: string;
  lines: CartLine[];
  heldAt: number;
}

interface CartState {
  type: FulfilmentType;
  tableNumber: string;
  guestName: string;
  guestPhone: string;
  notes: string;
  lines: CartLine[];
  heldOrders: HeldOrder[];

  setType: (t: FulfilmentType) => void;
  setTable: (n: string) => void;
  setGuest: (name: string, phone: string) => void;
  setNotes: (n: string) => void;

  add: (product: ProductResponse, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeLine: (productId: string) => void;
  setLineNotes: (productId: string, notes: string) => void;
  clear: () => void;

  hold: () => string;
  recall: (id: string) => void;
  drop: (id: string) => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      type: 'DINE_IN',
      tableNumber: '',
      guestName: '',
      guestPhone: '',
      notes: '',
      lines: [],
      heldOrders: [],

      setType: (type) => set({ type }),
      setTable: (tableNumber) => set({ tableNumber }),
      setGuest: (guestName, guestPhone) => set({ guestName, guestPhone }),
      setNotes: (notes) => set({ notes }),

      add: (product, quantity = 1) => set((state) => {
        const existing = state.lines.find((l) => l.productId === product.id);
        if (existing) {
          return {
            lines: state.lines.map((l) =>
              l.productId === product.id ? { ...l, quantity: l.quantity + quantity } : l,
            ),
          };
        }
        return {
          lines: [
            ...state.lines,
            {
              productId: product.id,
              name: product.name,
              unitPriceInPaise: product.priceInPaise,
              taxRate: product.taxRate,
              isTaxInclusive: product.isTaxInclusive,
              quantity,
            },
          ],
        };
      }),

      setQuantity: (productId, quantity) => set((state) => {
        if (quantity <= 0) {
          return { lines: state.lines.filter((l) => l.productId !== productId) };
        }
        return {
          lines: state.lines.map((l) =>
            l.productId === productId ? { ...l, quantity: Math.min(99, quantity) } : l,
          ),
        };
      }),

      removeLine: (productId) => set((state) => ({
        lines: state.lines.filter((l) => l.productId !== productId),
      })),

      setLineNotes: (productId, notes) => set((state) => ({
        lines: state.lines.map((l) => l.productId === productId ? { ...l, notes } : l),
      })),

      clear: () => set({
        lines: [], notes: '', tableNumber: '', guestName: '', guestPhone: '',
      }),

      hold: () => {
        const s = get();
        if (s.lines.length === 0) return '';
        const id = crypto.randomUUID();
        const label =
          s.type === 'DINE_IN' && s.tableNumber ? `Table ${s.tableNumber}` :
          s.guestName ? s.guestName :
          `Held ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
        const held: HeldOrder = {
          id, label, type: s.type,
          tableNumber: s.tableNumber || undefined,
          guestName: s.guestName || undefined,
          guestPhone: s.guestPhone || undefined,
          notes: s.notes || undefined,
          lines: s.lines, heldAt: Date.now(),
        };
        set((cur) => ({
          heldOrders: [held, ...cur.heldOrders],
          lines: [], notes: '', tableNumber: '', guestName: '', guestPhone: '',
        }));
        return id;
      },

      recall: (id) => set((state) => {
        const ho = state.heldOrders.find((h) => h.id === id);
        if (!ho) return state;
        return {
          ...state,
          lines: ho.lines,
          notes: ho.notes ?? '',
          type: ho.type,
          tableNumber: ho.tableNumber ?? '',
          guestName: ho.guestName ?? '',
          guestPhone: ho.guestPhone ?? '',
          heldOrders: state.heldOrders.filter((h) => h.id !== id),
        };
      }),

      drop: (id) => set((state) => ({
        heldOrders: state.heldOrders.filter((h) => h.id !== id),
      })),
    }),
    {
      name: 'satija-pos-cart-v1',
      partialize: (s) => ({
        lines: s.lines, heldOrders: s.heldOrders, type: s.type,
        tableNumber: s.tableNumber, guestName: s.guestName, guestPhone: s.guestPhone, notes: s.notes,
      }),
    },
  ),
);
