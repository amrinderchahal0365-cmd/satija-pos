/**
 * Order-flow client — cart → place → capture. Auth-aware: passes the
 * current access token on calls that should attribute to the customer.
 */

import { ApiClientError } from './api-client';
import { useAuth } from './auth-store';
import type { CartLine } from './cart-store';

const CLIENT_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export interface PlaceOrderInput {
  branchId: string;
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  items: Array<{ productId: string; quantity: number; notes?: string }>;
  guestName?: string;
  guestPhone?: string;
  couponCode?: string;
  loyaltyPointsToRedeem?: number;
  tipInPaise?: number;
  paymentMethod?: 'CASH' | 'UPI' | 'CARD' | 'WALLET' | 'NET_BANKING';
  preferredGateway?: 'RAZORPAY' | 'STRIPE';
  notes?: string;
}

export interface PlaceOrderResult {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    totalInPaise: number;
  };
  payment: {
    id: string;
    gateway: 'RAZORPAY' | 'STRIPE' | 'INTERNAL';
    gatewayOrderId: string | null;
    publicKey: string | null;
    clientSecret: string | null;
    amountInPaise: number;
    currency: string;
  };
}

export const ordersApi = {
  /** Generate a fresh idempotency key per checkout attempt. */
  newIdempotencyKey(): string {
    return crypto.randomUUID();
  },

  buildOrderItems(lines: CartLine[]): Array<{ productId: string; quantity: number }> {
    return lines.map((l) => ({ productId: l.productId, quantity: l.quantity }));
  },

  async place(input: PlaceOrderInput, idempotencyKey: string): Promise<PlaceOrderResult> {
    const accessToken = useAuth.getState().accessToken;
    const res = await fetch(`${CLIENT_BASE}/orders`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'idempotency-key': idempotencyKey,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(input),
    });
    return parse<PlaceOrderResult>(res);
  },

  async captureRazorpay(input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<{ paymentId: string; orderId: string }> {
    const res = await fetch(`${CLIENT_BASE}/payments/razorpay/capture`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
    return parse<{ paymentId: string; orderId: string }>(res);
  },

  async previewCoupon(code: string, subtotalInPaise: number) {
    const res = await fetch(
      `${CLIENT_BASE}/coupons/${encodeURIComponent(code)}?subtotalInPaise=${subtotalInPaise}`,
      { credentials: 'include' },
    );
    return parse<{
      code: string; name: string; description: string | null;
      type: 'PERCENT' | 'FLAT' | 'FREE_DELIVERY' | 'BUY_X_GET_Y';
      discountValue: number;
      maxDiscountInPaise: number | null; minOrderInPaise: number;
    }>(res);
  },
};

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  const body: unknown = text.length ? safeJson(text) : undefined;
  if (!res.ok) {
    const envelope =
      typeof body === 'object' && body !== null
        ? (body as { statusCode: number; message: string; errors?: Record<string, string[]> })
        : { statusCode: res.status, message: text || 'Request failed' };
    throw new ApiClientError(res.status, envelope);
  }
  return body as T;
}
function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}
