/**
 * Typed fetch wrapper around the Satija REST API.
 *
 * - Works in both Server Components (uses SATIJA_API_URL, can read cookies
 *   from the incoming request) and Client Components (uses NEXT_PUBLIC_API_URL).
 * - Sends Bearer access tokens when provided; the refresh-token cookie is
 *   handled automatically by the browser for client-side calls.
 * - Throws ApiClientError on non-2xx responses with the structured envelope
 *   from the API's AllExceptionsFilter.
 */

import type {
  AuthResponse,
  BranchResponse,
  CategoryResponse,
  PaginatedResponse,
  ProductResponse,
  UserResponse,
} from '@satija/types';

const SERVER_BASE = process.env.SATIJA_API_URL ?? 'http://localhost:4000/api/v1';
const CLIENT_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

function baseUrl(): string {
  return typeof window === 'undefined' ? SERVER_BASE : CLIENT_BASE;
}

export interface ApiClientErrorBody {
  statusCode: number;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
  path?: string;
  timestamp?: string;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly body: ApiClientErrorBody;

  constructor(status: number, body: ApiClientErrorBody) {
    super(body.message || `Request failed with status ${status}`);
    this.name = 'ApiClientError';
    this.status = status;
    this.body = body;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** Bearer access token. Optional — public endpoints don't require it. */
  accessToken?: string | null;
  /** JSON body (will be stringified). */
  json?: unknown;
  /** Next.js revalidation hints (server-side only). */
  next?: NextFetchRequestConfig;
  /** Force a new fetch regardless of cache. */
  cache?: RequestCache;
  /** Querystring params; null/undefined values are skipped. */
  query?: Record<string, string | number | boolean | null | undefined>;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(path.startsWith('/') ? path.slice(1) : path, `${baseUrl()}/`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { accessToken, json, next, cache, query, headers, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...((headers as Record<string, string>) ?? {}),
  };

  const init: RequestInit & { next?: NextFetchRequestConfig } = {
    ...rest,
    headers: finalHeaders,
    body: json !== undefined ? JSON.stringify(json) : (rest as RequestInit).body,
    credentials: 'include',
  };
  if (next) (init as { next?: NextFetchRequestConfig }).next = next;
  if (cache) init.cache = cache;

  const res = await fetch(buildUrl(path, query), init);

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const parsed: unknown = text.length ? safeJson(text) : undefined;

  if (!res.ok) {
    const body =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as ApiClientErrorBody)
        : { statusCode: res.status, message: text || 'Request failed' };
    throw new ApiClientError(res.status, body);
  }
  return parsed as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// ---------------------------------------------------------------------------
//  Catalog
// ---------------------------------------------------------------------------

export const catalogApi = {
  listCategories: (opts?: { page?: number; pageSize?: number; q?: string; isActive?: boolean }) =>
    request<PaginatedResponse<CategoryResponse>>('/categories', {
      query: opts,
      next: { revalidate: 60, tags: ['categories'] },
    }),

  getCategoryBySlug: (slug: string) =>
    request<CategoryResponse>(`/categories/by-slug/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60, tags: ['categories', `category:${slug}`] },
    }),

  listProducts: (opts?: {
    page?: number;
    pageSize?: number;
    q?: string;
    categorySlug?: string;
    isActive?: boolean;
    isAvailable?: boolean;
    sort?: 'popularity' | 'price' | 'name' | 'created';
    dir?: 'asc' | 'desc';
  }) =>
    request<PaginatedResponse<ProductResponse>>('/products', {
      query: opts,
      next: { revalidate: 60, tags: ['products'] },
    }),

  getProductBySlug: (slug: string) =>
    request<ProductResponse>(`/products/by-slug/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60, tags: ['products', `product:${slug}`] },
    }),
};

// ---------------------------------------------------------------------------
//  Branches
// ---------------------------------------------------------------------------

export const branchesApi = {
  list: () =>
    request<PaginatedResponse<BranchResponse>>('/branches', {
      query: { isActive: true, pageSize: 50 },
      next: { revalidate: 300, tags: ['branches'] },
    }),

  getBySlug: (slug: string) =>
    request<BranchResponse>(`/branches/by-slug/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300, tags: ['branches', `branch:${slug}`] },
    }),
};

// ---------------------------------------------------------------------------
//  Auth
// ---------------------------------------------------------------------------

export const authApi = {
  register: (input: { email: string; password: string; name: string; phone?: string; marketingConsent?: boolean }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', json: input, cache: 'no-store' }),

  login: (input: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', json: input, cache: 'no-store' }),

  refresh: () =>
    request<AuthResponse>('/auth/refresh', { method: 'POST', cache: 'no-store' }),

  logout: () =>
    request<void>('/auth/logout', { method: 'POST', cache: 'no-store' }),

  me: (accessToken: string) =>
    request<UserResponse>('/auth/me', { accessToken, cache: 'no-store' }),
};
