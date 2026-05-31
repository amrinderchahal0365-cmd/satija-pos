/**
 * Printer connection store. Holds the WebUSB adapter so it survives
 * across screens. Auto-reconnects to a previously-authorised printer
 * on terminal boot — operators don't have to re-pick the device every
 * morning. Cash-drawer pulse can be triggered without printing.
 */

'use client';

import { create } from 'zustand';
import {
  buildReceipt, isWebUsbAvailable, reconnectKnownPrinter, requestPrinter, type PrinterAdapter,
} from './escpos';

interface PrinterState {
  status: 'idle' | 'connecting' | 'connected' | 'error';
  adapter: PrinterAdapter | null;
  error: string | null;
  connect: () => Promise<void>;
  reconnect: () => Promise<void>;
  disconnect: () => Promise<void>;
  print: (bytes: Uint8Array) => Promise<void>;
  pulseDrawer: () => Promise<void>;
}

export const usePrinter = create<PrinterState>((set, get) => ({
  status: 'idle',
  adapter: null,
  error: null,

  connect: async () => {
    if (!isWebUsbAvailable()) {
      set({ status: 'error', error: 'WebUSB not available. Use Chrome / Edge.' });
      return;
    }
    set({ status: 'connecting', error: null });
    try {
      const adapter = await requestPrinter();
      set({ status: 'connected', adapter, error: null });
    } catch (err) {
      set({ status: 'error', error: (err as Error).message, adapter: null });
    }
  },

  reconnect: async () => {
    if (!isWebUsbAvailable()) return;
    if (get().status === 'connected') return;
    try {
      const adapter = await reconnectKnownPrinter();
      if (adapter) set({ status: 'connected', adapter, error: null });
    } catch {
      // No previously-authorised printer — operator must connect manually.
    }
  },

  disconnect: async () => {
    const adapter = get().adapter;
    if (adapter) {
      try { await adapter.close(); } catch { /* ignore */ }
    }
    set({ status: 'idle', adapter: null, error: null });
  },

  print: async (bytes) => {
    const adapter = get().adapter;
    if (!adapter) throw new Error('Printer not connected');
    await adapter.print(bytes);
  },

  pulseDrawer: async () => {
    const adapter = get().adapter;
    if (!adapter) throw new Error('Printer not connected');
    // ESC p 0 50 250 — pulse cash drawer pin 2 for ~50ms
    const pulse = buildReceipt([], { cut: false, cashDrawer: true });
    await adapter.print(pulse);
  },
}));
