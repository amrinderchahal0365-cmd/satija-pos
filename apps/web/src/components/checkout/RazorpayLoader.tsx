'use client';

import { useEffect } from 'react';

/**
 * Lazy-loads the Razorpay Checkout script exactly once. The script
 * exposes `window.Razorpay` which the checkout page reads. Loaded only
 * on /checkout to keep the rest of the site light.
 */
export function RazorpayLoader(): null {
  useEffect(() => {
    const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
    if (document.querySelector(`script[src="${SRC}"]`)) return;
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.dataset.satija = 'razorpay';
    document.head.appendChild(s);
  }, []);
  return null;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open(): void };
  }
}

export interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void; escape?: boolean };
}
