/**
 * Thin authenticated fetch wrapper for the POS app. Auth is required for
 * every endpoint — the POS is staff-only.
 */

import type {
  AuthResponse, BranchResponse, CategoryResponse, PaginatedResponse, ProductResponse, UserResponse,
} from '@satija/types';

const SERVER_BASE = process.env.SATIJA_API_URL ?? 'http://localhost:4000/api/v1';
const CLIENT_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

function baseUrl(): string {
  return typeof window === 'undefined' ? SERVER_BASE : CLIENT_BASE;
}

export interface ApiErrorBody {
  statusCode: number;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;
  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

interface Opts extends Omit<RequestInit, 'body'> {
  accessToken?: string | null;
  json?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
}

async function request<T>(path: string, opts: Opts = {}): Promise<T> {
  const url = new URL(path.startsWith('/') ? path.slice(1) : path, `${baseUrl()}/`);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v === undefined || v === null || v === '') continue;
      url.searchParams.set(k, String(v));
    }
  }
  const headers: Record<string, string> = {
    accept: 'application/json',
    ...(opts.json !== undefined ? { 'content-type': 'application/json' } : {}),
    ...(opts.accessToken ? { authorization: `Bearer ${opts.accessToken}` } : {}),
    ...((opts.headers as Record<string, string>) ?? {}),
  };
  const res = await fetch(url, {
    ...opts,
    credentials: 'include',
    headers,
    body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const parsed: unknown = text.length ? safeJson(text) : undefined;
  if (!res.ok) {
    const body =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as ApiErrorBody)
        : { statusCode: res.status, message: text || 'Request failed' };
    throw new ApiError(res.status, body);
  }
  return parsed as T;
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}

// ---------- POS endpoints ----------

export const api = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', json: { email, password } }),
  refresh: () => request<AuthResponse>('/auth/refresh', { method: 'POST' }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: (accessToken: string) => request<UserResponse>('/auth/me', { accessToken }),

  categories: (accessToken: string) =>
    request<PaginatedResponse<CategoryResponse>>('/categories', {
      accessToken, query: { isActive: true, pageSize: 50 },
    }),
  products: (accessToken: string, opts?: { categorySlug?: string; q?: string; pageSize?: number }) =>
    request<PaginatedResponse<ProductResponse>>('/products', {
      accessToken,
      query: { isActive: true, isAvailable: true, pageSize: opts?.pageSize ?? 100, ...opts },
    }),

  branches: () =>
    request<PaginatedResponse<BranchResponse>>('/branches', { query: { isActive: true, pageSize: 50 } }),

  placeOrder: (accessToken: string, body: unknown, idempotencyKey: string) =>
    request<{
      order: {
        id: string; orderNumber: string; totalInPaise: number; status: string;
        invoiceNumber: string | null; cgstInPaise: number; sgstInPaise: number;
        items: Array<{ id: string; productName: string; quantity: number; lineTotalInPaise: number; productPriceInPaise: number; productTaxRate: number }>;
        subtotalInPaise: number; taxInPaise: number; discountInPaise: number;
        tipInPaise: number; deliveryFeeInPaise: number; createdAt: string;
      };
      payment: {
        id: string; gateway: 'RAZORPAY' | 'STRIPE' | 'INTERNAL';
        gatewayOrderId: string | null; publicKey: string | null;
        clientSecret: string | null; amountInPaise: number; currency: string;
      };
    }>('/orders', {
      method: 'POST',
      json: body,
      accessToken,
      headers: { 'idempotency-key': idempotencyKey },
    }),

  listOrders: (accessToken: string, opts?: { branchId?: string; pageSize?: number; status?: string }) =>
    request<PaginatedResponse<{
      id: string; orderNumber: string; status: string; type: string; source: string;
      totalInPaise: number; createdAt: string; tableNumber: string | null;
      items: Array<{ id: string; productName: string; quantity: number; lineTotalInPaise: number }>;
    }>>('/orders', { accessToken, query: { pageSize: opts?.pageSize ?? 25, branchId: opts?.branchId, status: opts?.status } }),

  invoice: (accessToken: string, orderId: string) =>
    request<{
      invoiceNumber: string; issuedAt: string;
      branch: { name: string; address: string; gstNumber: string | null };
      customer: { name: string | null; phone: string | null };
      order: { orderNumber: string; type: string; placedAt: string };
      lines: Array<{
        description: string; quantity: number; unitPriceInPaise: number;
        taxRate: number; taxableInPaise: number; cgstInPaise: number; sgstInPaise: number; lineTotalInPaise: number;
      }>;
      subtotalInPaise: number; cgstInPaise: number; sgstInPaise: number;
      totalTaxInPaise: number; discountInPaise: number; tipInPaise: number;
      deliveryFeeInPaise: number; totalInPaise: number;
      payment: { method: string; status: string; capturedAt: string | null } | null;
    }>(`/orders/${orderId}/invoice`, { accessToken }),
};
